import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/shared/components/ui/Button'
import { TextField } from '@/shared/components/ui/TextField'
import { VoidReasonDialog } from '@/shared/components/ui/VoidReasonDialog'
import { formatWibDateLabel, formatWibTime } from '@/shared/lib/date'
import {
  acceptValidation,
  fetchAreas,
  fetchAdminCollectors,
  fetchSubmissionPhotoBlob,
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

  // filters (applied on "Terapkan")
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
    // Cancel flag + async; setState dipanggil di callback, bukan sinkron.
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
        {/* Filter */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <TextField
            name="search"
            label="Cari Nama Rumah/Petugas"
            value={searchInput}
            onChange={setSearchInput}
            showLabel
          />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="px-4 text-xs font-semibold text-neutral-700">Filter Petugas</span>
              <select
                value={collectorInput}
                onChange={(e) => {
                  setCollectorInput(e.target.value)
                }}
                className="h-11 rounded-full border border-neutral-200 bg-white px-5 text-sm text-neutral-800"
              >
                <option value="">Semua petugas</option>
                {collectors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="px-4 text-xs font-semibold text-neutral-700">Filter RT</span>
              <select
                value={areaInput}
                onChange={(e) => {
                  setAreaInput(e.target.value)
                }}
                className="h-11 rounded-full border border-neutral-200 bg-white px-5 text-sm text-neutral-800"
              >
                <option value="">Semua RT</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-3">
            <Button label="Terapkan" variant="pill-green" onClick={applyFilters} disabled={busy} />
          </div>
        </section>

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

function ValidationCard({
  item,
  busy,
  onAccept,
  onReject,
}: {
  item: PickupSubmission
  busy: boolean
  onAccept: (id: string) => void
  onReject: (item: PickupSubmission) => void
}): React.ReactElement {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const hasPhoto = item.photoKey !== null
  const house = item.record?.house
  const uploadTime = item.photoUploadedAt ?? item.createdAt

  useEffect(() => {
    if (!hasPhoto) return undefined
    const cancelled = { value: false }
    let url: string | null = null
    void fetchSubmissionPhotoBlob(item.id)
      .then((u) => {
        url = u
        if (!cancelled.value) setPhotoUrl(u)
      })
      .catch(() => undefined)
    return () => {
      cancelled.value = true
      if (url !== null) URL.revokeObjectURL(url)
    }
  }, [item.id, hasPhoto])

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex gap-3">
        {hasPhoto ? (
          photoUrl !== null ? (
            <img
              src={photoUrl}
              alt="Foto pengambilan"
              className="h-20 w-20 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <div className="h-20 w-20 shrink-0 rounded-lg bg-neutral-100" aria-busy="true" />
          )
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-[10px] text-neutral-500">
            Tanpa foto
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-neutral-900">{house?.ownerName ?? '—'}</p>
          <p className="text-xs text-neutral-600">
            {house?.rt ?? '—'} · {house?.gang ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-neutral-700">
            {item.record?.collectorId ?? item.submittedBy} · {String(item.declaredBags)} karung
          </p>
          <p className="text-[10px] text-neutral-500">
            {formatWibDateLabel(new Date(uploadTime))}, {formatWibTime(new Date(uploadTime))}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          label="Terima"
          variant="pill-green"
          disabled={busy}
          onClick={() => {
            onAccept(item.id)
          }}
        />
        <Button
          label="Tolak"
          variant="destructive"
          disabled={busy}
          onClick={() => {
            onReject(item)
          }}
        />
      </div>
    </article>
  )
}
