import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { PickupRow } from '@/shared/db/db'
import { ApiError } from '@/shared/api/http'
import {
  cacheTodayRows,
  fetchToday,
  fetchAdminAdjustments,
  listPendingPickupIds,
  listTodayFromDb,
  recordPickup as savePickup,
  skipPickup as saveSkip,
} from './service'
import type { TodayPickup } from './schemas'

export interface UseHouseListResult {
  rows: readonly PickupRow[]
  filtered: readonly PickupRow[]
  adminAdjustments: readonly TodayPickup[]
  pendingRecordIds: ReadonlySet<string>
  query: string
  setQuery: (query: string) => void
  loading: boolean
  offline: boolean
  refresh: () => Promise<void>
  recordPickup: typeof savePickup
  skipPickup: typeof saveSkip
}

const EMPTY_ROWS: readonly PickupRow[] = []

export function useHouseList(): UseHouseListResult {
  const [adminAdjustments, setAdminAdjustments] = useState<TodayPickup[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)

  // Local-First reaktif: daftar rumah langsung dari Dexie `db.pickups`.
  const rows = useLiveQuery(() => listTodayFromDb(), [], undefined) ?? EMPTY_ROWS
  // Item outbox pending/sending/failed untuk badge + anti-reset.
  const pendingRecordIds = useLiveQuery(() => listPendingPickupIds(), [], new Set<string>())

  useEffect(() => {
    const cancelled = { value: false }
    void (async () => {
      // sinkronisasi awal ditangani App.tsx (startSyncTriggers); di sini hanya baca/merge lokal.
      try {
        const remote = await fetchToday()
        let adminAdj: readonly TodayPickup[] | undefined
        let adjustmentFetchSucceeded = false
        try {
          adminAdj = await fetchAdminAdjustments()
          adjustmentFetchSucceeded = true
        } catch (caught: unknown) {
          console.warn('[pickups] gagal memuat penundaan terbaru:', caught)
        }
        await cacheTodayRows(remote, adminAdj)
        if (cancelled.value) return
        if (adjustmentFetchSucceeded) setAdminAdjustments([...(adminAdj ?? [])])
        setOffline(false)
      } catch (error) {
        if (!cancelled.value) setOffline(!(error instanceof ApiError && error.status !== null))
      }
      if (cancelled.value) return
      setLoading(false)
    })()
    return () => {
      cancelled.value = true
    }
  }, [])

  async function refresh(): Promise<void> {
    // tidak runPull di sini (cegah banjir 429); pull di App.tsx / tombol Sinkronkan.
    try {
      const remote = await fetchToday()
      const adminAdj = await fetchAdminAdjustments()
      await cacheTodayRows(remote, adminAdj)
      setAdminAdjustments([...adminAdj])
      setOffline(false)
    } catch (caught: unknown) {
      if (!(caught instanceof ApiError && caught.status !== null)) setOffline(true)
    }
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (needle === '') return rows
    return rows.filter(
      (row) =>
        row.house.ownerName.toLowerCase().includes(needle) ||
        `rt ${row.house.rt}`.toLowerCase().includes(needle) ||
        `gang ${row.house.gang}`.toLowerCase().includes(needle),
    )
  }, [rows, query])

  return {
    rows,
    filtered,
    adminAdjustments,
    pendingRecordIds,
    query,
    setQuery,
    loading,
    offline,
    refresh,
    recordPickup: savePickup,
    skipPickup: saveSkip,
  }
}
