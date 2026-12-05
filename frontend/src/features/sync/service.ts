import { ApiError, http, request } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import type { OutboxItem } from '@/shared/db/db'
import { pullResponseSchema, pushResponseSchema, type PushResponse } from './schemas'
import { showGlobalToast } from '@/shared/components/ui/toast-constants'
import { create } from 'zustand'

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

let pullInFlight: Promise<void> | null = null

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
    await db.transaction('rw', db.houses, db.pickups, db.meta, async () => {
      for (const house of response.houses) {
        // Jangan bandingkan `updatedAt`; client = source of truth, server = kebenaran setelah pull.
        await db.houses.put(house)
      }
      for (const pickup of response.pickups) {
        // Jika ada perubahan lokal `pending` untuk record ini, JANGAN timpa dengan server.
        if (hasPendingLocalChange(pendingOutbox, pickup.id)) continue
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
function hasPendingLocalChange(outbox: readonly OutboxItem[], pickupId: string): boolean {
  const prefix = `/pickups/${pickupId}/`
  return outbox.some((item) => item.status === 'pending' && item.url.startsWith(prefix))
}

/** Push snapshot lokal ke POST /sync/push; server menyelesaikan idempotensi/konflik. */
export async function pushLocalSnapshot(): Promise<PushResponse> {
  const [houses, pickups, payments, pendingOutbox] = await Promise.all([
    db.houses.toArray(),
    db.pickups.toArray(),
    db.payments.toArray(),
    db.outbox.where('status').equals('pending').toArray(),
  ])
  // Jangan kirim snapshot untuk record yang masih `pending` di outbox;
  // `runPush` (REST outbox) + `runPull` yang menyelaraskan. Hanya kirim data bersih.
  const cleanPickups = pickups.filter(
    (pickup) =>
      !hasPendingLocalChange(pendingOutbox, pickup.id) &&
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
    // Bersihkan antrean 'failed' lama (mis. konflik sebelumnya) supaya tidak nyangkut.
    const failedKeys = await db.outbox.where('status').equals('failed').primaryKeys()
    await db.outbox.bulkDelete(failedKeys)
    const items = await db.outbox.orderBy('createdAt').toArray()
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
  item: Omit<OutboxItem, 'createdAt' | 'attempts' | 'status'>,
): Promise<void> {
  await db.outbox.put({ ...item, createdAt: Date.now(), attempts: 0, status: 'pending' })
}

export async function refreshPendingCount(): Promise<number> {
  const count = await db.outbox.where('status').anyOf(['pending', 'sending', 'failed']).count()
  setSync({ failedCount: await db.outbox.where('status').equals('failed').count() })
  return count
}

/** Pemicu sinkron: app start, event online, dan interval saat aplikasi terbuka. */
export function startSyncTriggers(): () => void {
  void runPush().then(() => runPull())
  const onOnline = (): void => {
    void runPush().then(() => runPull())
  }
  window.addEventListener('online', onOnline)
  const interval = window.setInterval(() => {
    void runPush()
  }, 60_000)
  return () => {
    window.removeEventListener('online', onOnline)
    window.clearInterval(interval)
  }
}
