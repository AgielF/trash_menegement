import { z } from 'zod'
import { request } from '@/shared/api/http'
import { cachedGet, invalidateCache } from '@/shared/api/requestCache'
import { db, type PickupRow, type SubmissionRow } from '@/shared/db/db'
import { enqueueOutbox } from '@/features/sync/service'
import { useAuthStore } from '@/features/auth/store'
import { newId } from '@/shared/lib/id'
import { getTodayWib, nowWib, toWibDateString } from '@/shared/lib/date'
import type { ProcessedImage } from './imageProcessor'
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
export async function cacheTodayRows(
  rows: readonly TodayPickup[],
  adminAdjustmentRows?: readonly TodayPickup[],
): Promise<void> {
  const today = todayKey()
  const endOfToday = `${today}T23:59:59.999Z`
  const rowsById = new Map(rows.map((row) => [row.id, row]))
  for (const row of adminAdjustmentRows ?? []) rowsById.set(row.id, row)

  await db.transaction('rw', db.pickups, db.outbox, db.submissions, async () => {
    const remoteRows = [...rowsById.values()]
    const localRows = (await Promise.all(remoteRows.map((row) => db.pickups.get(row.id)))).filter(
      (row): row is PickupRow => row !== undefined,
    )
    const pendingSubmissionRows = await db.submissions
      .where('status')
      .equals('menunggu_unggah')
      .toArray()
    const pendingSubmissionRecordIds = new Set(
      pendingSubmissionRows.map((submission) => submission.recordId),
    )
    const mergedRows = mergeTodayPickupRows(
      remoteRows,
      localRows,
      adminAdjustmentRows,
      today,
      pendingSubmissionRecordIds,
    )

    for (const row of mergedRows) {
      // Jangan cache record tanpa rumah valid / nama pemilik kosong.
      if (row.house.ownerName.trim() === '') continue
      await db.pickups.put(row)
    }

    // Rekonsiliasi: hapus record lokal `belum_diambil` yang dueDate <= hari ini
    // namun sudah tidak ada di respons server (mis. dueDate digeser ke tanggal penundaan),
    // selama tidak ada mutasi outbox yang masih pending/sending untuk record tersebut.
    const pendingIds = await collectPickupIds(['pending', 'sending'])
    const localDueRows = await db.pickups.where('dueDate').belowOrEqual(endOfToday).toArray()
    const staleIds = localDueRows
      .filter(
        (localRow) =>
          localRow.pickupStatus === 'belum_diambil' &&
          !rowsById.has(localRow.id) &&
          !pendingIds.has(localRow.id),
      )
      .map((localRow) => localRow.id)
    if (staleIds.length > 0) {
      await db.pickups.bulkDelete(staleIds)
    }
  })
}

/** Merge server pickup/adjustment rows with local skips without losing pending user skips. */
export function mergeTodayPickupRows(
  remoteRows: readonly TodayPickup[],
  localRows: readonly PickupRow[],
  adminAdjustmentRows: readonly TodayPickup[] | undefined,
  today: string,
  pendingSubmissionRecordIds: ReadonlySet<string> = new Set(),
): PickupRow[] {
  const rowsById = new Map(remoteRows.map((row) => [row.id, row]))
  const localById = new Map(localRows.map((row) => [row.id, row]))
  const adminSkipsByRecord = new Map(
    (adminAdjustmentRows ?? []).map((row) => [
      row.id,
      row.skips.filter(
        (skip) =>
          skip.skipDate === today &&
          (skip.source === 'admin_adjustment' || skip.reason.startsWith('Ditunda admin:')),
      ),
    ]),
  )
  for (const row of adminAdjustmentRows ?? []) rowsById.set(row.id, row)

  return [...rowsById.values()].map((row) => {
    const localSkips = localById.get(row.id)?.skips ?? []
    const skipsByDate = new Map<string, PickupRow['skips'][number]>()
    for (const skip of localSkips) {
      const isAdminAdjustment =
        skip.source === 'admin_adjustment' || skip.reason.startsWith('Ditunda admin:')
      if (adminAdjustmentRows !== undefined && skip.skipDate === today && isAdminAdjustment) {
        continue
      }
      skipsByDate.set(skip.skipDate, skip)
    }
    for (const skip of row.skips) skipsByDate.set(skip.skipDate, skip)
    for (const skip of adminSkipsByRecord.get(row.id) ?? []) {
      skipsByDate.set(skip.skipDate, skip)
    }
    const local = localById.get(row.id)
    if (pendingSubmissionRecordIds.has(row.id) && local !== undefined) {
      return { ...local, skips: [...skipsByDate.values()] }
    }
    return {
      ...row,
      validationStatus:
        row.validationStatus !== undefined ? row.validationStatus : local?.validationStatus,
      currentSubmissionId:
        row.currentSubmissionId !== undefined
          ? row.currentSubmissionId
          : local?.currentSubmissionId,
      currentSubmission:
        row.currentSubmission !== undefined ? row.currentSubmission : local?.currentSubmission,
      skips: [...skipsByDate.values()],
    }
  })
}

export function isAdminAdjustedToday(row: PickupRow, today: string): boolean {
  return row.skips.some((skip) => {
    // `@db.Date` → 'YYYY-MM-DDT00:00:00.000Z'; bandingkan string 10 karakter pertama.
    // Tidak memakai `new Date(...)`/`toWibDateString` agar tidak terkena shift UTC vs WIB.
    const skipDateStr = skip.skipDate.split('T')[0]
    return skipDateStr === today && skip.source === 'admin_adjustment'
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

/** GET /pickups/today — bypass cache because schedule changes can originate on another device. */
export async function fetchToday(): Promise<readonly TodayPickup[]> {
  // cachedGet: TTL + dedupe + invalidateCache('/pickups/') agar tidak menembak backend berulang.
  const result = await cachedGet(
    { method: 'GET', url: '/pickups/today' },
    todayHousesResponseSchema,
  )
  if (Array.isArray(result)) return result
  return result.records
}

/** Cache stats TTL 5 menit. Cache key dinamis per `range`. */
const STATS_CACHE_TTL_MS = 5 * 60 * 1000

/** GET /pickups/stats?range=... — cachedGet (TTL 5m + dedupe); invalidate saat mutasi. */
export async function fetchStats(range: StatsRange): Promise<StatsResponse> {
  return cachedGet(
    { method: 'GET', url: '/pickups/stats', params: { range } },
    statsResponseSchema,
    { ttl: STATS_CACHE_TTL_MS },
  )
}

/**
 * Simpan deklarasi pickup dan submission secara lokal; jumlah resmi baru dibuat
 * server setelah admin menerima validasi.
 */
export async function savePickupWithSubmission(
  record: PickupRow,
  bagsCount: number,
  photo: ProcessedImage,
): Promise<PickupRow> {
  const capturedAt = nowWib()
  const nowIso = capturedAt.toISOString()
  const existingSubmissions = await db.submissions.where('recordId').equals(record.id).toArray()
  const attemptNo =
    Math.max(
      record.currentSubmission?.attemptNo ?? 0,
      existingSubmissions.reduce(
        (maxAttempt, submission) => Math.max(maxAttempt, submission.attemptNo),
        0,
      ),
    ) + 1
  const userId = useAuthStore.getState().user?.id
  if (userId === undefined) throw new Error('Sesi pengguna diperlukan untuk antrean offline.')
  const submissionId = newId()
  const updated: PickupRow = {
    ...record,
    pickupStatus: 'sudah_diambil',
    pickedAt: nowIso,
    bagsCount: 0,
    feeAmount: 0,
    paymentStatus: 'belum_bayar',
    validationStatus: 'menunggu_foto',
    currentSubmissionId: submissionId,
    currentSubmission: {
      id: submissionId,
      attemptNo,
      declaredBags: bagsCount,
      status: 'menunggu_foto',
      rejectReason: null,
      photoSha256: photo.sha256,
      clientCapturedAt: nowIso,
    },
    updatedAt: nowIso,
  }
  const submission: SubmissionRow = {
    id: submissionId,
    userId,
    recordId: record.id,
    status: 'menunggu_unggah',
    attemptNo,
    declaredBags: bagsCount,
    clientCapturedAt: nowIso,
    photoSha256: photo.sha256,
    photoBuffer: photo.buffer,
    mime: photo.mime,
    width: photo.width,
    height: photo.height,
    createdAt: capturedAt.getTime(),
  }
  const metadataBody = {
    pickups: [
      {
        id: updated.id,
        houseId: updated.houseId,
        dueDate: updated.dueDate,
        pickupStatus: updated.pickupStatus,
        pickedAt: updated.pickedAt,
        bagsCount: 0,
        feeAmount: 0,
        paymentStatus: updated.paymentStatus,
        updatedAt: updated.updatedAt,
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
  await db.transaction('rw', db.pickups, db.submissions, db.outbox, async () => {
    await db.pickups.put(updated)
    await db.submissions.put(submission)
    await db.outbox.put({
      clientRef: submissionId,
      userId,
      type: 'metadata',
      method: 'POST',
      url: '/sync/push',
      body: metadataBody,
      createdAt: capturedAt.getTime(),
      attempts: 0,
      status: 'pending',
    })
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
    type: 'metadata',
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
  const activeRows = rows.filter((row) => {
    if (isAdminAdjustedToday(row, today)) return false
    if (row.pickupStatus === 'sudah_diambil') {
      // sudah diambil hari ini
      return row.pickedAt !== null && toWibDateString(new Date(row.pickedAt)) === today
    }
    // belum diambil: hanya tunggakan/jadwal <= hari ini (filter hantu masa depan).
    return row.dueDate.slice(0, 10) <= today
  })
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
  const pendingSubmissions = await db.submissions
    .where('status')
    .equals('menunggu_unggah')
    .toArray()
  const pendingIds = new Set(pendingSubmissions.map((submission) => submission.recordId))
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

/** Fetch admin adjustments for today directly; stale cache would hide a new delay banner. */
export async function fetchAdminAdjustments(): Promise<readonly TodayPickup[]> {
  // cachedGet + invalidateCache agar penundaan baru tidak disembunyikan cache basi.
  return cachedGet(
    { method: 'GET', url: '/pickups/today/admin-adjustments' },
    todayPickupSchema.array(),
  )
}

/** "Jadwal Saya" — 4 minggu ke depan untuk rumah/wilayah petugas. */
export interface MyScheduleDay {
  date: string
  originalDate: string | null
  totalHouses: number
  isPostponed: boolean
  reason: string | null
  houses: { id: string; ownerName: string; rt: string; gang: string }[]
}

export async function fetchMySchedule(): Promise<readonly MyScheduleDay[]> {
  const schema = z.array(
    z.object({
      date: z.string(),
      originalDate: z.string().nullable().default(null),
      totalHouses: z.number().int(),
      isPostponed: z.boolean(),
      reason: z.string().nullable(),
      houses: z
        .array(
          z.object({
            id: z.string(),
            ownerName: z.string(),
            rt: z.string(),
            gang: z.string(),
          }),
        )
        .default([]),
    }),
  )
  return cachedGet({ method: 'GET', url: '/pickups/my-schedule' }, schema)
}
