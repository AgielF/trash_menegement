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

export interface UseHouseListResult {
  rows: readonly PickupRow[]
  filtered: readonly PickupRow[]
  adminAdjustments: readonly PickupRow[]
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
  const [adminAdjustments, setAdminAdjustments] = useState<PickupRow[]>([])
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
      try {
        const remote = await fetchToday()
        await cacheTodayRows(remote)
        if (!cancelled.value) setOffline(false)
      } catch (error) {
        if (!cancelled.value) setOffline(!(error instanceof ApiError && error.status !== null))
      }
      const adminAdj = await fetchAdminAdjustments().catch(() => [] as readonly PickupRow[])
      if (cancelled.value) return
      setAdminAdjustments(adminAdj as PickupRow[])
      setLoading(false)
    })()
    return () => {
      cancelled.value = true
    }
  }, [])

  async function refresh(): Promise<void> {
    // `rows`/`pendingRecordIds` reaktif via useLiveQuery; segarkan admin saja.
    const adminAdj = await fetchAdminAdjustments().catch(() => [] as readonly PickupRow[])
    setAdminAdjustments(adminAdj as PickupRow[])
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
