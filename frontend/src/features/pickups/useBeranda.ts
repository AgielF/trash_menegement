import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ApiError } from '@/shared/api/http'
import { useToast } from '@/shared/components/ui/toast-constants'
import {
  pushLocalSnapshot,
  refreshPendingCount,
  runPull,
  runPush,
  runUploadWorker,
  useSyncStore,
} from '@/features/sync/service'
import {
  cacheTodayRows,
  fetchAdminAdjustments,
  fetchStats,
  fetchToday,
  gatherBeranda,
  startDayOnline,
  type BerandaSnapshot,
} from './service'
import type { StatsResponse } from './schemas'

export function useBeranda(): {
  stats: StatsResponse | null
  local: BerandaSnapshot | null
  offline: boolean
  loading: boolean
  starting: boolean
  startError: string | null
  syncing: boolean
  pendingCount: number | null
  startDay: () => Promise<boolean>
  sync: () => Promise<void>
} {
  const { showToast } = useToast()
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [offline, setOffline] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [pendingCount, setPendingCount] = useState<number | null>(null)

  // Local-First: statistik reaktif langsung dari Dexie (db.pickups + db.payments).
  // `recordPickup` menulis db.pickups → `useLiveQuery` memicu render ulang tanpa sync.
  const localReactive = useLiveQuery(() => gatherBeranda(), [], undefined)

  useEffect(() => {
    const cancelled = { value: false }
    void (async () => {
      let isOffline = false
      try {
        // sinkronisasi awal ditangani App.tsx; di sini hanya baca/merge lokal.
        const remote = await fetchToday()
        let adminAdjustments
        try {
          adminAdjustments = await fetchAdminAdjustments()
        } catch (caught: unknown) {
          console.warn('[beranda] gagal memuat penundaan terbaru:', caught)
        }
        await cacheTodayRows(remote, adminAdjustments)
      } catch (error) {
        isOffline = !(error instanceof ApiError && error.status !== null)
      }
      if (!isOffline) {
        try {
          const response = await fetchStats('today')
          if (!cancelled.value) setStats(response)
        } catch (error) {
          if (!(error instanceof ApiError && error.status !== null) && !cancelled.value) {
            setStats(null)
          }
        }
      }
      if (cancelled.value) return
      setOffline(isOffline)
    })()
    void refreshPendingCount().then((count) => {
      if (!cancelled.value) setPendingCount(count)
    })
    return () => {
      cancelled.value = true
    }
  }, [])

  async function startDay(): Promise<boolean> {
    setStartError(null)
    setStarting(true)
    try {
      await startDayOnline()
      return true
    } catch (error) {
      if (error instanceof ApiError && error.status === null) {
        setStartError('Tidak dapat terhubung ke server. Pastikan Anda online.')
      } else {
        setStartError(error instanceof ApiError ? error.message : 'Gagal memulai hari.')
      }
      return false
    } finally {
      setStarting(false)
    }
  }

  async function sync(): Promise<void> {
    setSyncing(true)
    try {
      await runPush()
      await runUploadWorker()
      // Snapshot lokal bisa memuat ID basi setelah re-seed DB; jangan gagalkan
      // seluruh sinkronisasi. Outbox bersih (flushOne) + Pull menyelaraskan.
      try {
        await pushLocalSnapshot()
      } catch {
        // konflik updatedAt sudah dihapus di backend; ID basi tidak nyangkut outbox.
      }
      await runPull()
      const count = await refreshPendingCount()
      setPendingCount(count)
      const syncError = useSyncStore.getState().lastError
      if (syncError !== null) {
        showToast(syncError, 'warning')
      } else {
        showToast(
          count > 0 ? `${count.toString()} data masih menunggu sinkron.` : 'Sinkronisasi selesai.',
          'success',
        )
      }
    } catch {
      showToast('Sinkronisasi gagal.', 'error')
    } finally {
      setSyncing(false)
    }
  }

  return {
    stats,
    local: localReactive ?? null,
    offline,
    loading: localReactive === undefined,
    starting,
    startError,
    syncing,
    pendingCount,
    startDay,
    sync,
  }
}
