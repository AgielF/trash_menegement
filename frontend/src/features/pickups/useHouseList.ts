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
  savePickupWithSubmission,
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
  savePickupWithSubmission: typeof savePickupWithSubmission
  skipPickup: typeof saveSkip
}

const EMPTY_ROWS: readonly PickupRow[] = []

function isNetworkOfflineError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  return error instanceof ApiError && error.status === null
}

export function useHouseList(): UseHouseListResult {
  const [adminAdjustments, setAdminAdjustments] = useState<TodayPickup[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )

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
        if (!cancelled.value) {
          if (isNetworkOfflineError(error)) {
            setOffline(true)
          } else {
            console.warn('[pickups] gagal memuat daftar rumah:', error)
          }
        }
      }
      if (cancelled.value) return
      setLoading(false)
    })()

    function handleOnline(): void {
      void refresh()
    }
    function handleOffline(): void {
      setOffline(true)
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      cancelled.value = true
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  async function refresh(): Promise<void> {
    // tidak runPull di sini (cegah banjir 429); pull di App.tsx / tombol Sinkronkan.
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
      if (adjustmentFetchSucceeded) setAdminAdjustments([...(adminAdj ?? [])])
      setOffline(false)
    } catch (caught: unknown) {
      if (isNetworkOfflineError(caught)) {
        setOffline(true)
      } else {
        console.warn('[pickups] gagal menyegarkan daftar rumah:', caught)
      }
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
    savePickupWithSubmission,
    skipPickup: saveSkip,
  }
}
