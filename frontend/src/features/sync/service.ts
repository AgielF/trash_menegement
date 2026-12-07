import { request } from '@/shared/api/http'
import { invalidateCache } from '@/shared/api/requestCache'
import { db } from '@/shared/db/db'
import type { OutboxItem } from '@/shared/db/db'
import { useAuthStore } from '@/features/auth/store'
import { pushResponseSchema, type PushResponse } from './schemas'
import { pullOnce, hasPendingLocalChange, cleanupInvalidLocalPickups } from './pull'
import { pushOnce } from './push'
import { uploadPendingSubmissions } from './upload-worker'
import { setSync, useSyncStore } from './sync-state'

export { useSyncStore }
export { cleanupInvalidLocalPickups }

/**
 * Sinkron offline-first:
 * - PULL: /sync/pull?lastSyncedAt=... → validasi skema → upsert ke Dexie
 *   (server menang bila `updatedAt` lokal tidak lebih baru).
 * - PUSH: kirim isi outbox (antrian REST) satu per satu; galat jaringan
 *   menghentikan proses tanpa membuang item; galat bisnis ditandai `failed`
 *   dan ditampilkan ke pengguna.
 */

let pullInFlight: Promise<void> | null = null
let pushInFlight: Promise<void> | null = null
let uploadWorkerInFlight: Promise<void> | null = null

export function runPull(): Promise<void> {
  // In-flight guard: pemanggilan paralel berbagi satu promise; tidak memicu request baru.
  if (pullInFlight !== null) return pullInFlight
  pullInFlight = pullOnce()
    .then(() => {
      if (useSyncStore.getState().lastError === null) invalidateCache('/pickups/')
    })
    .finally(() => {
      pullInFlight = null
    })
  return pullInFlight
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

export function runPush(): Promise<void> {
  // In-flight guard: pemanggilan paralel berbagi satu promise; tidak memicu request baru.
  if (pushInFlight !== null) return pushInFlight
  pushInFlight = pushOnce().finally(() => {
    pushInFlight = null
  })
  return pushInFlight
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
