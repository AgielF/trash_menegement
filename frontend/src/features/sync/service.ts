import { ApiError, http, request } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import type { OutboxItem, PickupRow, SubmissionRow } from '@/shared/db/db'
import {
  pullResponseSchema,
  pushResponseSchema,
  submissionPhotoResponseSchema,
  type PushResponse,
} from './schemas'
import { showGlobalToast } from '@/shared/components/ui/toast-constants'
import { create } from 'zustand'
import { useAuthStore } from '@/features/auth/store'

/**
 * Sinkron offline-first:
 * - PULL: /sync/pull?lastSyncedAt=... → validasi skema → upsert ke Dexie
 *   (server menang bila `updatedAt` lokal tidak lebih baru).
 * - PUSH: kirim isi outbox (antrian REST) satu per satu; galat jaringan
 *   menghentikan proses tanpa membuang item; galat bisnis ditandai `failed`
 *   dan ditampilkan ke pengguna.
 */

interface SyncState {
  syncing: boolean
  lastError: string | null
  failedCount: number
  lastPulledAt: string | null
}

export const useSyncStore = create<SyncState>(() => ({
  syncing: false,
  lastError: null,
  failedCount: 0,
  lastPulledAt: null,
}))

function setSync(partial: Partial<SyncState>): void {
  useSyncStore.setState(partial)
}

const LAST_SYNC_KEY = 'lastSyncedAt'
const PHOTO_UPLOAD_INTERVAL_MS = 7_500

let pullInFlight: Promise<void> | null = null
let uploadWorkerInFlight: Promise<void> | null = null
let lastPhotoAttemptAt = 0

export function runPull(): Promise<void> {
  // In-flight guard: pemanggilan paralel berbagi satu promise; tidak memicu request baru.
  if (pullInFlight !== null) return pullInFlight
  pullInFlight = pullOnce().finally(() => {
    pullInFlight = null
  })
  return pullInFlight
}

async function pullOnce(): Promise<void> {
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
function hasPendingLocalChange(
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

/** Push snapshot lokal ke POST /sync/push; server menyelesaikan idempotensi/konflik. */
export async function pushLocalSnapshot(): Promise<PushResponse> {
  const [houses, pickups, payments, pendingOutbox, pendingSubmissions] = await Promise.all([
    db.houses.toArray(),
    db.pickups.toArray(),
    db.payments.toArray(),
    db.outbox.where('status').equals('pending').toArray(),
    db.submissions.where('status').equals('menunggu_unggah').toArray(),
  ])
  const pendingSubmissionRecordIds = new Set(
    pendingSubmissions.map((submission) => submission.recordId),
  )
  // Jangan kirim snapshot untuk record yang masih `pending` di outbox;
  // `runPush` (REST outbox) + `runPull` yang menyelaraskan. Hanya kirim data bersih.
  const cleanPickups = pickups.filter(
    (pickup) =>
      (pickup.validationStatus === 'diterima' || pickup.validationStatus === 'legacy') &&
      !hasPendingLocalChange(pendingOutbox, pickup.id) &&
      !pendingSubmissionRecordIds.has(pickup.id) &&
      // Buang data cacat `belum_diambil` + `bagsCount===0`.
      !(pickup.pickupStatus === 'belum_diambil' && (pickup.bagsCount ?? 0) === 0),
  )
  return request(
    {
      method: 'POST',
      url: '/sync/push',
      data: {
        houses: houses.map((house) => ({
          id: house.id,
          ownerName: house.ownerName,
          rt: house.rt,
          gang: house.gang,
          addressNote: house.addressNote,
          defaultFee: house.defaultFee,
          nextDueDate: house.nextDueDate,
          intervalDays: house.intervalDays,
          isActive: house.isActive,
          updatedAt: house.updatedAt,
        })),
        pickups: cleanPickups.map((pickup) => ({
          id: pickup.id,
          houseId: pickup.houseId,
          dueDate: pickup.dueDate,
          pickupStatus: pickup.pickupStatus,
          pickedAt: pickup.pickedAt,
          bagsCount: pickup.bagsCount,
          feeAmount: pickup.feeAmount,
          paymentStatus: pickup.paymentStatus,
          updatedAt: pickup.updatedAt,
        })),
        payments: payments
          .filter((payment) => payment.voidedAt === null)
          .map((payment) => ({
            id: payment.id,
            recordId: payment.recordId,
            amount: payment.amount,
            paidAt: payment.paidAt,
            note: payment.note,
          })),
      },
    },
    pushResponseSchema,
  )
}

/** Error karena ID tidak ditemukan di server (stale ID, mis. setelah re-seed DB). */
function isStaleIdError(error: ApiError): boolean {
  return error.status === 404 || error.status === 422
}

/** Keluarkan satu item outbox; return true bila perlu berhenti (jaringan/gagal-tetap). */
async function flushOne(item: OutboxItem): Promise<boolean> {
  if (item.status === 'failed') {
    // Item gagal lama tidak boleh nyangkut: keluarkan dari outbox.
    await db.outbox.delete(item.clientRef)
    return false
  }
  try {
    await db.outbox.update(item.clientRef, { status: 'sending' })
    await http.request({ method: item.method, url: item.url, data: item.body })
    await db.outbox.delete(item.clientRef)
    return false // lanjut ke item berikutnya
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status !== null) {
      // ID basi (data rumah/pengambilan sudah tidak ada, mis. DB di-reset):
      // tidak akan pernah bisa disinkronkan → keluarkan dari outbox + beri tahu.
      if (isStaleIdError(error)) {
        await db.outbox.delete(item.clientRef)
        setSync({ lastError: `Gagal Sinkronisasi: ${error.message}` })
        showGlobalToast(`Gagal sinkronisasi: ${error.message}`, 'error')
        return false
      }
      // Galat bisnis/konflik lain (mis. 403/400): JANGAN biarkan nyangkut;
      // keluarkan dari outbox + tampilkan error; runPull tidak menimpa diam-diam.
      await db.outbox.delete(item.clientRef)
      setSync({ lastError: `Gagal Sinkronisasi: ${error.message}` })
      showGlobalToast(`Gagal sinkronisasi: ${error.message}`, 'error')
      return false
    }
    // Jaringan bermasalah: berhenti di item ini, coba lagi nanti.
    return true
  }
}

let pushInFlight: Promise<void> | null = null

export function runPush(): Promise<void> {
  // In-flight guard: pemanggilan paralel berbagi satu promise; tidak memicu request baru.
  if (pushInFlight !== null) return pushInFlight
  pushInFlight = pushOnce().finally(() => {
    pushInFlight = null
  })
  return pushInFlight
}

async function pushOnce(): Promise<void> {
  setSync({ syncing: true, lastError: null })
  try {
    const userId = useAuthStore.getState().user?.id
    if (userId === undefined) return
    // Bersihkan antrean 'failed' lama (mis. konflik sebelumnya) supaya tidak nyangkut.
    const userItems = await db.outbox.where('userId').equals(userId).toArray()
    const failedKeys = userItems
      .filter((item) => item.status === 'failed')
      .map((item) => item.clientRef)
    await db.outbox.bulkDelete(failedKeys)
    const items = userItems
      .filter((item) => item.status !== 'failed' && item.url !== '/sync/push')
      .sort((left, right) => left.createdAt - right.createdAt)
    for (const item of items) {
      const shouldStop = await flushOne(item)
      if (shouldStop) break
    }
    const failed = await db.outbox.where('status').equals('failed').count()
    setSync({ failedCount: failed })
  } finally {
    setSync({ syncing: false })
  }
}

export async function enqueueOutbox(
  item: Omit<OutboxItem, 'createdAt' | 'attempts' | 'status' | 'userId'>,
): Promise<void> {
  const userId = useAuthStore.getState().user?.id
  if (userId === undefined) throw new Error('Sesi pengguna diperlukan untuk antrean offline.')
  await db.outbox.put({ ...item, userId, createdAt: Date.now(), attempts: 0, status: 'pending' })
}

/** Push metadata dahulu, kemudian upload foto satu per satu dengan jeda minimum. */
export function runUploadWorker(): Promise<void> {
  if (uploadWorkerInFlight !== null) return uploadWorkerInFlight
  uploadWorkerInFlight = uploadPendingSubmissions().finally(() => {
    uploadWorkerInFlight = null
  })
  return uploadWorkerInFlight
}

async function uploadPendingSubmissions(): Promise<void> {
  const userId = useAuthStore.getState().user?.id
  if (userId === undefined) return

  const pending = await db.submissions
    .where('status')
    .equals('menunggu_unggah')
    .filter((submission) => submission.userId === userId)
    .toArray()
  pending.sort((left, right) => (left.createdAt ?? 0) - (right.createdAt ?? 0))

  for (const submission of pending) {
    try {
      let current: SubmissionRow = submission
      if (current.metadataSynced !== true) {
        const pickup = await db.pickups.get(current.recordId)
        if (pickup === undefined) throw new Error('Data pengambilan lokal tidak ditemukan.')
        if (current.photoSha256 === null || current.clientCapturedAt === null) {
          throw new Error('Metadata foto tidak lengkap untuk diunggah.')
        }
        const metadataOutbox = await db.outbox
          .where('userId')
          .equals(userId)
          .filter((item) => item.clientRef === current.id)
          .first()
        const metadataBody = metadataOutbox?.body ?? buildSubmissionMetadata(pickup, current)
        const response = await request(
          {
            method: 'POST',
            url: '/sync/push',
            data: metadataBody,
          },
          pushResponseSchema,
        )
        if (response.pickupConflicts.includes(pickup.id)) {
          throw new Error('Metadata pengambilan mengalami konflik sinkronisasi.')
        }
        await db.transaction('rw', db.submissions, db.outbox, async () => {
          await db.submissions.update(current.id, { metadataSynced: true })
          if (metadataOutbox !== undefined) await db.outbox.delete(metadataOutbox.clientRef)
        })
        current = { ...current, metadataSynced: true }
      }

      if (current.photoBuffer === undefined) {
        throw new Error('Foto lokal tidak tersedia untuk diunggah.')
      }
      const waitMs = PHOTO_UPLOAD_INTERVAL_MS - (Date.now() - lastPhotoAttemptAt)
      if (lastPhotoAttemptAt > 0 && waitMs > 0) await delay(waitMs)

      const formData = new FormData()
      const photoMime = current.mime ?? 'image/jpeg'
      formData.append(
        'file',
        new Blob([current.photoBuffer], { type: photoMime }),
        `${current.id}.jpg`,
      )
      lastPhotoAttemptAt = Date.now()
      const photoResponse = await request(
        {
          method: 'POST',
          url: `/pickups/submissions/${encodeURIComponent(current.id)}/photo`,
          data: formData,
        },
        submissionPhotoResponseSchema,
      )
      if (photoResponse.id !== current.id) {
        throw new Error('Respons unggah foto tidak cocok dengan submission.')
      }

      const { photoBuffer: _omit, ...completedData } = current
      void _omit.valueOf()
      const completed: SubmissionRow = {
        ...completedData,
        status: 'menunggu_validasi',
        mime: photoMime,
        rejectReason: null,
      }
      await db.transaction('rw', db.submissions, db.pickups, async () => {
        await db.submissions.put(completed)
        await db.pickups.update(current.recordId, {
          validationStatus: 'menunggu_validasi',
          currentSubmission: {
            id: current.id,
            attemptNo: current.attemptNo,
            declaredBags: current.declaredBags,
            status: 'menunggu_validasi',
            rejectReason: null,
            photoSha256: current.photoSha256,
            clientCapturedAt: current.clientCapturedAt,
          },
        })
      })
    } catch {
      setSync({ lastError: 'Unggah foto tertunda; akan dicoba lagi saat sinkronisasi berikutnya.' })
      return
    }
  }
}

function buildSubmissionMetadata(
  pickup: PickupRow,
  submission: SubmissionRow,
): { pickups: Record<string, unknown>[] } {
  return {
    pickups: [
      {
        id: pickup.id,
        houseId: pickup.houseId,
        dueDate: pickup.dueDate,
        pickupStatus: pickup.pickupStatus,
        pickedAt: pickup.pickedAt,
        bagsCount: 0,
        feeAmount: 0,
        paymentStatus: pickup.paymentStatus,
        updatedAt: pickup.updatedAt,
        submission: {
          id: submission.id,
          attemptNo: submission.attemptNo,
          declaredBags: submission.declaredBags,
          clientCapturedAt: submission.clientCapturedAt,
          photoSha256: submission.photoSha256,
        },
      },
    ],
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds))
}

export async function refreshPendingCount(): Promise<number> {
  const [outboxCount, uploadedMetadataWaitingForPhoto] = await Promise.all([
    db.outbox.where('status').anyOf(['pending', 'sending', 'failed']).count(),
    db.submissions
      .where('status')
      .equals('menunggu_unggah')
      .filter((submission) => submission.metadataSynced === true)
      .count(),
  ])
  const count = outboxCount + uploadedMetadataWaitingForPhoto
  setSync({ failedCount: await db.outbox.where('status').equals('failed').count() })
  return count
}

/** Pemicu sinkron: app start, event online, dan interval saat aplikasi terbuka. */
export function startSyncTriggers(): () => void {
  void runPush()
    .then(() => runUploadWorker())
    .then(() => runPull())
  const onOnline = (): void => {
    void runPush()
      .then(() => runUploadWorker())
      .then(() => runPull())
  }
  window.addEventListener('online', onOnline)
  const interval = window.setInterval(() => {
    void runPush().then(() => runUploadWorker())
  }, 60_000)
  return () => {
    window.removeEventListener('online', onOnline)
    window.clearInterval(interval)
  }
}
