import { request } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import type { OutboxItem, SubmissionRow } from '@/shared/db/db'
import { useAuthStore } from '@/features/auth/store'
import { pullResponseSchema } from './schemas'
import { setSync, useSyncStore } from './sync-state'

const LAST_SYNC_KEY = 'lastSyncedAt'

export async function pullOnce(): Promise<void> {
  // Jika sebelumnya ada error sinkronisasi, JANGAN diam-diam menimpa status UI.
  if (useSyncStore.getState().lastError !== null) return
  try {
    const userId = useAuthStore.getState().user?.id
    const stored = await db.meta.get(LAST_SYNC_KEY)
    const response = await request(
      {
        method: 'GET',
        url: '/sync/pull',
        params: stored !== undefined ? { lastSyncedAt: stored.value } : undefined,
      },
      pullResponseSchema,
    )
    // Anti-overwrite: catat perubahan lokal `pending` di outbox.
    const pendingOutbox = await db.outbox.where('status').equals('pending').toArray()
    const pendingSubmissions = await db.submissions
      .where('status')
      .equals('menunggu_unggah')
      .toArray()
    const pendingSubmissionRecordIds = new Set(
      pendingSubmissions.map((submission) => submission.recordId),
    )
    await db.transaction('rw', db.houses, db.pickups, db.submissions, db.meta, async () => {
      for (const house of response.houses) {
        // Jangan bandingkan `updatedAt`; client = source of truth, server = kebenaran setelah pull.
        await db.houses.put(house)
      }
      for (const pickup of response.pickups) {
        // Jika ada perubahan lokal `pending` untuk record ini, JANGAN timpa dengan server.
        if (hasPendingLocalChange(pendingOutbox, pickup.id, pendingSubmissionRecordIds)) continue
        const local = await db.pickups.get(pickup.id)
        // Jangan bandingkan `updatedAt`; tarik data server apa adanya.
        {
          const house = await db.houses.get(pickup.houseId)
          // Hydrate `house`; JANGAN simpan record tanpa rumah valid / ownerName kosong.
          const resolvedHouse =
            pickup.house ??
            (house !== undefined
              ? {
                  id: house.id,
                  ownerName: house.ownerName,
                  rt: house.rt,
                  gang: house.gang,
                  addressNote: house.addressNote,
                  routeOrder: house.routeOrder,
                }
              : local?.house)
          if (
            resolvedHouse === undefined ||
            typeof resolvedHouse.ownerName !== 'string' ||
            resolvedHouse.ownerName.trim() === '' ||
            (house !== undefined && house.deletedAt !== null)
          ) {
            continue
          }

          if (pickup.currentSubmission !== undefined && pickup.currentSubmission !== null) {
            const currentSubmission = pickup.currentSubmission

            const localSubmission: SubmissionRow | undefined = await db.submissions.get(
              currentSubmission.id,
            )
            const storedUserId: unknown = localSubmission?.userId
            const localUserId = typeof storedUserId === 'string' ? storedUserId : undefined
            const submissionUserId = userId ?? localUserId

            if (submissionUserId !== undefined) {
              const payload: SubmissionRow = {
                ...(localSubmission ?? {}),
                id: currentSubmission.id,
                userId: submissionUserId,
                recordId: pickup.id,
                attemptNo: currentSubmission.attemptNo,
                declaredBags: currentSubmission.declaredBags,
                status: currentSubmission.status,
                clientCapturedAt: currentSubmission.clientCapturedAt ?? null,
                photoSha256: currentSubmission.photoSha256 ?? null,
                rejectReason: currentSubmission.rejectReason,
              }

              await db.submissions.put(payload)
            }
          }
          await db.pickups.put({ ...pickup, house: resolvedHouse })
        }
      }
      // Rekonsiliasi penuh: `PickupRecord` lokal yang tidak ada di server
      // (dan tidak pending lokal) dihapus agar tidak tersisa data hantu.
      const serverIds = new Set(response.pickups.map((p) => p.id))
      const pendingIds = new Set(
        pendingOutbox.map((i) => {
          const prefix = '/pickups/'
          if (!i.url.startsWith(prefix)) return ''
          return i.url.slice(prefix.length).split('/')[0] ?? ''
        }),
      )
      for (const recordId of pendingSubmissionRecordIds) pendingIds.add(recordId)
      const localPickups = await db.pickups.toArray()
      const toDelete = localPickups
        .filter((p) => !serverIds.has(p.id) && !pendingIds.has(p.id))
        .map((p) => p.id)
      if (toDelete.length > 0) await db.pickups.bulkDelete(toDelete)
      // Simpan watermark baik pada sync pertama maupun sync inkremental.
      await db.meta.put({ key: LAST_SYNC_KEY, value: response.serverTime })
    })
    await cleanupInvalidLocalPickups()
    // `lastError` di-reset null HANYA setelah sinkronisasi benar-benar sukses.
    setSync({ lastPulledAt: response.serverTime, lastError: null })
  } catch {
    // Catch galat sinkron secara diam: layar tetap menyaji data Dexie.
    setSync({ lastError: 'Sinkronisasi gagal — melanjutkan mode offline.' })
  }
}

/** Bersihkan `db.pickups` lokal tanpa rumah valid / ownerName kosong (data anomali). */
export async function cleanupInvalidLocalPickups(): Promise<void> {
  const pickups = await db.pickups.toArray()
  const invalidIds = pickups
    .filter((p) => typeof p.house.ownerName !== 'string' || p.house.ownerName.trim() === '')
    .map((p) => p.id)
  if (invalidIds.length === 0) return
  await db.pickups.bulkDelete(invalidIds)
}

/** Apakah outbox `pending` memuat perubahan untuk `PickupRecord` id ini? */
export function hasPendingLocalChange(
  outbox: readonly OutboxItem[],
  pickupId: string,
  pendingSubmissionRecordIds: ReadonlySet<string> = new Set(),
): boolean {
  const prefix = `/pickups/${pickupId}/`
  return (
    pendingSubmissionRecordIds.has(pickupId) ||
    outbox.some((item) => item.status === 'pending' && item.url.startsWith(prefix))
  )
}
