import { request } from '@/shared/api/http'
import { cachedGet, invalidateCache } from '@/shared/api/requestCache'
import { db, type PickupRow } from '@/shared/db/db'
import { enqueueOutbox } from '@/features/sync/service'
import { newId } from '@/shared/lib/id'
import { getTodayWib, toWibDateString } from '@/shared/lib/date'
import {
  startDayResponseSchema,
  statsResponseSchema,
  todayHousesResponseSchema,
  todayPickupSchema,
} from './schemas'
import type { StartDayResponse, StatsRange, StatsResponse, TodayPickup } from './schemas'

export const PICKUP_FEE_PER_SACK = 5000

/** "Hari ini" menurut kalender WIB sebagai YYYY-MM-DD. */
export function todayKey(): string {
  return toWibDateString(getTodayWib())
}

/**
 * Simpan respons "today" ke Dexie agar layar cukup dari database lokal.
 * Jangan menimpa perubahan lokal yang lebih baru (mis. skip offline) dan
 * jangan menghapus skip lokal bila remote belum membawa data skip-nya.
 */
export async function cacheTodayRows(rows: readonly TodayPickup[]): Promise<void> {
  await db.transaction('rw', db.pickups, async () => {
    for (const row of rows) {
      // Jangan cache record tanpa rumah valid / nama pemilik kosong.
      if (row.house.ownerName.trim() === '') continue
      const local = await db.pickups.get(row.id)
      // Tidak bandingkan `updatedAt` (tidak ada konflik waktu); client = source of truth.
      // Skip lokal dipertahankan bila remote belum membawa data skip-nya.
      const skips =
        row.skips.length === 0 && local !== undefined && local.skips.length > 0
          ? local.skips
          : row.skips
      await db.pickups.put({ ...row, skips })
    }
  })
}

/**
 * POST /pickups/start-day — butuh koneksi karena aksi ini membuat record di server.
 * Setelah sukses, cache GET /pickups/* dibuang agar Daftar Rumah memuat data baru.
 */
export async function startDayOnline(): Promise<StartDayResponse> {
  const response = await request(
    { method: 'POST', url: '/pickups/start-day' },
    startDayResponseSchema,
  )
  const rows = response.records ?? response.houses ?? []
  await cacheTodayRows(rows)
  await db.sessions.put({
    collectorId: response.session.collectorId,
    sessionDate: response.session.sessionDate,
    status: 'in_progress',
    startedAt: response.session.startedAt,
    finishedAt: response.session.finishedAt,
  })
  invalidateCache('/pickups/')
  return response
}

/** GET /pickups/today — kontrak resmi, lewat cache TTL + dedupe (anti-429). */
export async function fetchToday(): Promise<readonly TodayPickup[]> {
  const result = await cachedGet(
    { method: 'GET', url: '/pickups/today' },
    todayHousesResponseSchema,
  )
  if (Array.isArray(result)) return result
  return result.records
}

/** GET /pickups/stats?range=... — sumber utama kartu Beranda, lewat cache. */
export async function fetchStats(range: StatsRange): Promise<StatsResponse> {
  return cachedGet({ method: 'GET', url: '/pickups/stats', params: { range } }, statsResponseSchema)
}

/**
 * PATCH /pickups/:id/pickup — offline-first: tulis Dexie dulu, antre ke outbox;
 * runPush() mengirim PATCH fisik nanti (server validasi = sumber kebenaran).
 */
export async function recordPickup(record: PickupRow, bagsCount: number): Promise<PickupRow> {
  const nowIso = new Date().toISOString()
  const updated: PickupRow = {
    ...record,
    pickupStatus: 'sudah_diambil',
    pickedAt: nowIso,
    bagsCount,
    feeAmount: bagsCount * PICKUP_FEE_PER_SACK,
    paymentStatus: 'belum_bayar',
    updatedAt: nowIso,
  }
  await db.pickups.put(updated)
  await enqueueOutbox({
    clientRef: newId(),
    method: 'PATCH',
    url: `/pickups/${record.id}/pickup`,
    body: { sacksCount: bagsCount },
  })
  invalidateCache('/pickups/')
  return updated
}

/** POST /pickups/:id/skip — upsert per (recordId, skipDate): aman diulang ulang. */
export async function skipPickup(record: PickupRow, reason: string): Promise<PickupRow> {
  const today = todayKey()
  const skipId = newId()
  const nowIso = new Date().toISOString()
  const others = record.skips.filter((skip) => skip.skipDate !== today)
  const updated: PickupRow = {
    ...record,
    skips: [
      ...others,
      { id: skipId, recordId: record.id, skipDate: today, reason, createdAt: nowIso },
    ],
    updatedAt: nowIso,
  }
  await db.pickups.put(updated)
  await enqueueOutbox({
    clientRef: skipId,
    method: 'POST',
    url: `/pickups/${record.id}/skip`,
    body: { reason },
  })
  invalidateCache('/pickups/')
  return updated
}

/**
 * Daftar "hari ini" ala /pickups/today, dihitung dari Dexie (offline-first):
 * belum_diambil ATAU sudah_diambil dengan pickedAt hari ini WIB; rumah aktif.
 */
export async function listTodayFromDb(): Promise<PickupRow[]> {
  const today = todayKey()
  // API/Dexie dueDate is usually an ISO timestamp (e.g. YYYY-MM-DDT00:00:00.000Z),
  // so comparing it with a date-only YYYY-MM-DD excludes same-day records lexically.
  const endOfToday = `${today}T23:59:59.999Z`
  const rows = await db.pickups.where('dueDate').belowOrEqual(endOfToday).toArray()
  const activeRows = rows.filter(
    (row) =>
      (row.pickupStatus === 'belum_diambil' ||
        (row.pickedAt !== null && toWibDateString(new Date(row.pickedAt)) === today)) &&
      !row.skips.some(
        (skip) =>
          skip.skipDate === today &&
          (skip.source === 'admin_adjustment' || skip.reason.startsWith('Ditunda admin:')),
      ),
  )
  return activeRows.sort((a, b) => {
    const orderA = a.house.routeOrder ?? Number.MAX_SAFE_INTEGER
    const orderB = b.house.routeOrder ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) return orderA - orderB
    return a.dueDate.localeCompare(b.dueDate)
  })
}

/** Record pengambilan dengan aksi pickup/skip yang belum tersinkron ke server. */
export async function listPendingPickupIds(): Promise<ReadonlySet<string>> {
  return collectPickupIds(['pending', 'sending', 'failed'])
}

async function collectPickupIds(
  statuses: readonly ('pending' | 'sending' | 'failed')[],
): Promise<ReadonlySet<string>> {
  const items = await db.outbox
    .where('status')
    .anyOf([...statuses])
    .toArray()
  const pendingIds = new Set<string>()
  for (const item of items) {
    const prefix = '/pickups/'
    const suffix = item.url.endsWith('/pickup')
      ? '/pickup'
      : item.url.endsWith('/skip')
        ? '/skip'
        : null
    if (!item.url.startsWith(prefix) || suffix === null) continue
    const recordId = item.url.slice(prefix.length, -suffix.length)
    if (recordId !== '') pendingIds.add(recordId)
  }
  return pendingIds
}

/** Ringkasan kartu Beranda (progres, Karung, Uang) — logika murni di atas data Dexie. */
export interface BerandaSnapshot {
  pickedToday: number
  remaining: number
  bagsToday: number
  moneyToday: number
  skippedToday: number
  adminAdjustedToday: number
}

export async function gatherBeranda(): Promise<BerandaSnapshot> {
  const today = todayKey()
  const rows = await listTodayFromDb()
  let pickedToday = 0
  let remaining = 0
  let bagsToday = 0
  let skippedToday = 0
  for (const row of rows) {
    if (row.pickupStatus === 'sudah_diambil') {
      pickedToday += 1
      if (row.bagsCount !== null) bagsToday += row.bagsCount
    } else if (row.skips.some((skip) => skip.skipDate === today)) {
      skippedToday += 1
    }
    if (row.pickupStatus === 'belum_diambil') remaining += 1
  }
  const allPickups = await db.pickups.toArray()
  const adminAdjustedToday = allPickups.filter((row) =>
    row.skips.some(
      (skip) =>
        skip.skipDate === today &&
        (skip.source === 'admin_adjustment' || skip.reason.startsWith('Ditunda admin:')),
    ),
  ).length
  // Kartu Uang: pembayaran aktif dengan paidAt hari WIB — dari Dexie (offline-first).
  const payments = await db.payments.toArray()
  const moneyToday = payments
    .filter(
      (payment) => payment.voidedAt === null && toWibDateString(new Date(payment.paidAt)) === today,
    )
    .reduce((total, payment) => total + payment.amount, 0)
  return { pickedToday, remaining, bagsToday, moneyToday, skippedToday, adminAdjustedToday }
}

/** Fetch admin adjustments for today — for banner display. */
export async function fetchAdminAdjustments(): Promise<readonly TodayPickup[]> {
  return cachedGet(
    { method: 'GET', url: '/pickups/today/admin-adjustments' },
    todayPickupSchema.array(),
  )
}
