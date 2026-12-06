import { toWibDateString } from '@/shared/lib/date'
import type { PickupRow } from '@/shared/db/db'
import type { OutstandingRow } from './schemas'

/**
 * Fungsi murni agregasi keuangan (bisa dites) — tanpa akses Dexie/HTTP.
 * Sisa = feeAmount − Σ pembayaran aktif (voidedAt === null).
 */

export interface KasbonHouse {
  houseId: string
  ownerName: string
  rt: string
  gang: string
  sisaEstimate: number
  recordCount: number
  /** Ada aksi pickup/skip lokal yang belum tersinkron → badge "Belum Sinkron". */
  pendingSync?: boolean
}

export interface PaymentLite {
  recordId: string
  amount: number
  voidedAt: string | null
}

/** Rumah induk valid: ada, tidak terhapus (lokal), ownerName terisi. */
function hasValidHouse(record: PickupRow): boolean {
  const house = record.house as PickupRow['house'] | null | undefined
  if (house === null || house === undefined) return false
  if (typeof house.ownerName !== 'string' || house.ownerName.trim() === '') return false
  return true
}

/** Rangkum kasbon per rumah dari catatan pengambilan + pembayaran lokal. */
export function summarizeKasbon(
  records: readonly PickupRow[],
  payments: readonly PaymentLite[],
  pendingRecordIds: ReadonlySet<string> = new Set(),
): KasbonHouse[] {
  const paidByRecord = new Map<string, number>()
  for (const payment of payments) {
    if (payment.voidedAt === null) {
      paidByRecord.set(payment.recordId, (paidByRecord.get(payment.recordId) ?? 0) + payment.amount)
    }
  }
  const byHouse = new Map<string, KasbonHouse>()
  for (const record of records) {
    if (record.validationStatus !== 'diterima' && record.validationStatus !== 'legacy') continue
    if (record.pickupStatus !== 'sudah_diambil') continue
    // Defensive: tolak record tanpa rumah valid / nama pemilik kosong.
    if (!hasValidHouse(record)) continue
    // Hanya tagihan yang benar-benar diambil (jumlah karung > 0).
    if ((record.bagsCount ?? 0) <= 0) continue
    // Kasbon: tagihan yang belum lunas (jangan sembunyikan hanya karena belum sinkron).
    if (record.paymentStatus === 'lunas') continue
    // Total tagihan > 0.
    if (record.feeAmount <= 0) continue
    const paid = paidByRecord.get(record.id) ?? 0
    const sisa = Math.max(0, record.feeAmount - paid)
    if (sisa <= 0) continue
    const current = byHouse.get(record.houseId) ?? {
      houseId: record.houseId,
      ownerName: record.house.ownerName,
      rt: record.house.rt,
      gang: record.house.gang,
      sisaEstimate: 0,
      recordCount: 0,
      pendingSync: false,
    }
    current.sisaEstimate += sisa
    current.recordCount += 1
    if (pendingRecordIds.has(record.id)) current.pendingSync = true
    byHouse.set(record.houseId, current)
  }
  return [...byHouse.values()].sort((a, b) => b.sisaEstimate - a.sisaEstimate)
}

/** Saring pembayaran aktif (tidak void) pada tanggal WIB tertentu ("YYYY-MM-DD"). */
export function activePaymentsOfDay<T extends { paidAt: string; voidedAt: string | null }>(
  payments: readonly T[],
  wibDate: string,
): T[] {
  return payments.filter(
    (payment) => payment.voidedAt === null && toWibDateString(new Date(payment.paidAt)) === wibDate,
  )
}

/** Gabungkan tagihan backend + lokal; `id` sama → prioritaskan data lokal (Dexie, belum sinkron). */
export function mergeOutstanding(
  remote: readonly OutstandingRow[],
  local: readonly OutstandingRow[],
): OutstandingRow[] {
  const byId = new Map<string, OutstandingRow>()
  for (const row of remote) {
    if (row.validationStatus === 'diterima' || row.validationStatus === 'legacy') {
      byId.set(row.id, row)
    }
  }
  for (const row of local) {
    if (row.validationStatus === 'diterima' || row.validationStatus === 'legacy') {
      byId.set(row.id, row) // lokal menang
    }
  }
  return [...byId.values()]
}
