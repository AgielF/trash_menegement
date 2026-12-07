import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/shared/components/ui/Button'
import { VoidReasonDialog } from '@/shared/components/ui/VoidReasonDialog'
import { ValidationCard } from './validations/ValidationCard'
import { ValidationFilters } from './validations/ValidationFilters'
import {
  acceptValidation,
  fetchAreas,
  fetchAdminCollectors,
  fetchValidations,
  rejectValidation,
  type AdminCollector,
  type Area,
  type PickupSubmission,
} from './api'

/** Tahap 5 — Admin: antrean validasi pengambilan. Filter server-side (query params). */
export function AdminValidationsPage(): React.ReactElement {
  const [items, setItems] = useState<PickupSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)

  const [searchInput, setSearchInput] = useState('')
  const [collectorInput, setCollectorInput] = useState('')
  const [areaInput, setAreaInput] = useState('')
  const [applied, setApplied] = useState<{ search: string; collectorId: string; areaId: string }>({
    search: '',
    collectorId: '',
    areaId: '',
  })

  const [collectors, setCollectors] = useState<readonly AdminCollector[]>([])
  const [areas, setAreas] = useState<readonly Area[]>([])
  const [rejectTarget, setRejectTarget] = useState<PickupSubmission | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(
    async (nextPage: number): Promise<void> => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetchValidations({
          page: nextPage,
          pageSize: 20,
          status: 'menunggu_validasi',
          ...(applied.search !== '' ? { search: applied.search } : {}),
          ...(applied.collectorId !== '' ? { collectorId: applied.collectorId } : {}),
          ...(applied.areaId !== '' ? { areaId: applied.areaId } : {}),
        })
        setItems(res.data)
        setHasMore(res.hasMore)
        setPage(nextPage)
      } catch (caught: unknown) {
        setError(caught instanceof Error ? caught.message : 'Gagal memuat antrean validasi.')
      } finally {
        setLoading(false)
      }
    },
    [applied],
  )

  useEffect(() => {
    const cancelled = { value: false }
    void (async () => {
      await load(1)
      if (cancelled.value) return
    })()
    return () => {
      cancelled.value = true
    }
  }, [load])

  useEffect(() => {
    const cancelled = { value: false }
    void fetchAdminCollectors()
      .then((rows) => {
        if (!cancelled.value) setCollectors(rows)
      })
      .catch(() => undefined)
    void fetchAreas()
      .then((rows) => {
        if (!cancelled.value) setAreas(rows)
      })
      .catch(() => undefined)
    return () => {
      cancelled.value = true
    }
  }, [])

  function applyFilters(): void {
    setApplied({ search: searchInput.trim(), collectorId: collectorInput, areaId: areaInput })
  }

  async function onAccept(id: string): Promise<void> {
    setBusy(true)
    try {
      await acceptValidation(id)
      await load(page)
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'Gagal menerima.')
    } finally {
      setBusy(false)
    }
  }

  async function onReject(id: string, reason: string): Promise<void> {
    setBusy(true)
    try {
      await rejectValidation(id, reason)
      setRejectTarget(null)
      await load(page)
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'Gagal menolak.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-surface pb-6">
      <header className="rounded-b-3xl bg-brand px-5 pt-4 pb-6 text-white">
        <h1 className="text-lg font-bold">Validasi Pengambilan</h1>
        <p className="text-xs font-medium">Antrean pengajuan petugas</p>
      </header>

      <main className="flex flex-col gap-3 px-4 py-4">
        <ValidationFilters
          searchInput={searchInput}
          collectorInput={collectorInput}
          areaInput={areaInput}
          collectors={collectors}
          areas={areas}
          busy={busy}
          onSearchInputChange={setSearchInput}
          onCollectorInputChange={setCollectorInput}
          onAreaInputChange={setAreaInput}
          onApply={applyFilters}
        />

        {error !== null ? (
          <p role="alert" className="text-xs text-status-kasbon">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="text-center text-xs text-neutral-500" aria-busy="true">
            Memuat…
          </p>
        ) : items.length === 0 ? (
          <p className="text-center text-sm text-neutral-500">Tidak ada antrean validasi.</p>
        ) : (
          items.map((item) => (
            <ValidationCard
              key={item.id}
              item={item}
              busy={busy}
              onAccept={(id) => {
                void onAccept(id)
              }}
              onReject={(t) => {
                setRejectTarget(t)
              }}
            />
          ))
        )}

        {!loading && hasMore ? (
          <div className="mt-1">
            <Button
              label="Muat lebih banyak"
              variant="pill-green"
              disabled={busy}
              onClick={() => {
                void load(page + 1)
              }}
            />
          </div>
        ) : null}
      </main>

      {rejectTarget !== null ? (
        <VoidReasonDialog
          title="Tolak pengajuan"
          subtitle={`Tolak pengajuan ${rejectTarget.record?.house?.ownerName ?? ''}`}
          busy={busy}
          error={error}
          onCancel={() => {
            setRejectTarget(null)
          }}
          onConfirm={(reason) => {
            void onReject(rejectTarget.id, reason)
          }}
        />
      ) : null}
    </div>
  )
}
