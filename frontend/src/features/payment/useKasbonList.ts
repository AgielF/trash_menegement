import { useLiveQuery } from 'dexie-react-hooks'
import { listKasbonHouses } from './service'
import type { KasbonHouse } from './aggregate'

/**
 * F13 — daftar kasbon reaktif dari Dexie (offline-first).
 * `useLiveQuery` otomatis membaca ulang `db.pickups`/`db.payments`
 * saat pickup lokal (mis. F7) atau pembayaran mengubah data.
 * Kasbon tidak bergantung pada `pendingRecordIds`/status server: selama ada
 * `db.pickups` `paymentStatus==='belum_bayar'`, `bagsCount>0`, sisa>0 → tampil.
 */
export function useKasbonList(): {
  houses: readonly KasbonHouse[]
  loading: boolean
} {
  const houses = useLiveQuery(() => listKasbonHouses(), [], undefined)

  return { houses: houses ?? [], loading: houses === undefined }
}
