import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
import { Logo } from '@/shared/components/ui/Logo'
import { PlaceholderAvatar } from '@/shared/components/ui/Placeholder'
import { useAuthStore } from '@/features/auth/store'
import { formatWibDateLabel, getTodayWib } from '@/shared/lib/date'
import { LogOut, Plus, Edit, MapPin, Users, ArrowRightLeft, Trash2, X } from 'lucide-react'
import { APP_PATHS } from '@/config/routes'
import { toast } from '@/shared/components/ui/toast-constants'
import { ConfirmModal } from '@/shared/components/ui/ConfirmModal'
import { invalidateCache } from '@/shared/api/requestCache'
import { ApiError } from '@/shared/api/http'
import {
  fetchAreas,
  createArea,
  updateArea,
  assignCollector,
  removeCollectorFromArea,
  deleteArea,
  fetchAdminCollectors,
  type Area,
  type AdminCollector,
} from './api'

export function AdminAreasPage(): React.ReactElement {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()
  const [areas, setAreas] = useState<readonly Area[]>([])
  const [collectors, setCollectors] = useState<readonly AdminCollector[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createName, setCreateName] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [editingArea, setEditingArea] = useState<Area | null>(null)
  const [editName, setEditName] = useState('')
  const [editRouteNotes, setEditRouteNotes] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [assigningArea, setAssigningArea] = useState<Area | null>(null)
  const [removingCollectorId, setRemovingCollectorId] = useState<string | null>(null)
  const [assignCollectorId, setAssignCollectorId] = useState('')
  const [assignError, setAssignError] = useState<string | null>(null)
  const [deletingArea, setDeletingArea] = useState<Area | null>(null)
  const [pendingDeleteArea, setPendingDeleteArea] = useState<Area | null>(null)

  const fetchAreasAndCollectors = useCallback((): void => {
    void Promise.all([fetchAreas(), fetchAdminCollectors()])
      .then(([areasData, collectorsData]) => {
        setAreas(areasData)
        setCollectors(collectorsData)
        setError(null)
      })
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError && caught.status === 429
            ? 'Gagal memuat data. Harap tunggu sebentar.'
            : caught instanceof ApiError
              ? caught.message
              : 'Gagal memuat data wilayah.',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    fetchAreasAndCollectors()
  }, [fetchAreasAndCollectors, refreshVersion])

  function onLogout(): void {
    logout({ force: true })
    void navigate(APP_PATHS.login)
  }

  function handleCreateArea(e: React.SyntheticEvent): void {
    e.preventDefault()
    setCreateError(null)
    const trimmed = createName.trim()
    if (!trimmed) {
      setCreateError('Nama wilayah wajib diisi')
      return
    }
    createArea(trimmed)
      .then(() => {
        toast(`Wilayah ${trimmed} berhasil dibuat`, 'success')
        setShowCreateModal(false)
        setCreateName('')
        invalidateCache('/admin/areas')
        setRefreshVersion((v) => v + 1)
      })
      .catch((caught: unknown) => {
        setCreateError(caught instanceof ApiError ? caught.message : 'Gagal membuat wilayah')
      })
  }

  function handleUpdateArea(e: React.SyntheticEvent): void {
    e.preventDefault()
    setEditError(null)
    if (!editingArea) return
    const trimmed = editName.trim()
    if (!trimmed) {
      setEditError('Nama wilayah wajib diisi')
      return
    }
    updateArea(editingArea.id, {
      name: trimmed,
      routeNotes: editRouteNotes.trim() ? editRouteNotes.trim() : null,
    })
      .then(() => {
        toast(`Wilayah ${trimmed} berhasil diperbarui`, 'success')
        setEditingArea(null)
        setEditName('')
        setEditRouteNotes('')
        invalidateCache('/admin/areas')
        setRefreshVersion((v) => v + 1)
      })
      .catch((caught: unknown) => {
        setEditError(caught instanceof ApiError ? caught.message : 'Gagal memperbarui wilayah')
      })
  }

  function handleDeleteArea(area: Area): void {
    setPendingDeleteArea(area)
  }

  async function confirmDeleteArea(): Promise<void> {
    if (pendingDeleteArea === null) return
    const area = pendingDeleteArea
    setPendingDeleteArea(null)
    setDeletingArea(area)
    try {
      await deleteArea(area.id)
      toast(`Wilayah ${area.name} berhasil dihapus`, 'success')
      invalidateCache('/admin/areas')
      setRefreshVersion((v) => v + 1)
    } catch (caught: unknown) {
      toast(caught instanceof ApiError ? caught.message : 'Gagal menghapus wilayah', 'error')
    } finally {
      setDeletingArea(null)
    }
  }

  function handleAssignCollector(e: React.SyntheticEvent): void {
    e.preventDefault()
    setAssignError(null)
    if (!assigningArea || !assignCollectorId) {
      setAssignError('Pilih petugas')
      return
    }
    assignCollector(assigningArea.id, assignCollectorId)
      .then(() => {
        toast(`Petugas untuk ${assigningArea.name} berhasil ditetapkan`, 'success')
        setAssigningArea(null)
        setAssignCollectorId('')
        invalidateCache('/admin/areas')
        setRefreshVersion((v) => v + 1)
      })
      .catch((caught: unknown) => {
        setAssignError(caught instanceof ApiError ? caught.message : 'Gagal menetapkan petugas')
      })
  }

  function openEditModal(area: Area): void {
    setEditingArea(area)
    setEditName(area.name)
    setEditRouteNotes(area.routeNotes ?? '')
    setEditError(null)
  }

  function openAssignModal(area: Area): void {
    setAssigningArea(area)
    setAssignCollectorId('')
    setAssignError(null)
  }

  function handleRemoveCollector(area: Area, collectorId: string): void {
    const collectorName = area.collectors.find((p) => p.collector.id === collectorId)?.collector
      .fullName
    setRemovingCollectorId(collectorId)
    removeCollectorFromArea(area.id, collectorId)
      .then(() => {
        toast(`Petugas ${collectorName ?? collectorId} di ${area.name} dihapus`, 'success')
        invalidateCache('/admin/areas')
        setRefreshVersion((v) => v + 1)
      })
      .catch((caught: unknown) => {
        toast(
          caught instanceof ApiError ? caught.message : 'Gagal menghapus petugas dari wilayah',
          'error',
        )
      })
      .finally(() => {
        setRemovingCollectorId(null)
      })
  }

  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] bg-surface pb-6">
      <CurvedHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlaceholderAvatar />
            <span className="text-lg font-bold">{user?.fullName ?? 'Admin'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Logo />
            <button
              type="button"
              onClick={() => {
                onLogout()
              }}
              aria-label="Keluar"
              title="Keluar"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-brand"
            >
              <LogOut aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        </div>
        <p className="mt-1 text-xs font-medium opacity-90">{formatWibDateLabel(getTodayWib())}</p>
      </CurvedHeader>

      <section className="relative -mt-8 rounded-tl-[3rem] bg-surface px-5 pt-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-neutral-900">Wilayah &amp; Rute</h1>
          <button
            type="button"
            onClick={() => {
              setShowCreateModal(true)
              setCreateName('')
              setCreateError(null)
            }}
            className="flex items-center gap-2 rounded-2xl bg-brand px-4 py-2 text-white text-sm font-medium shadow-sm transition hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Tambah Wilayah
          </button>
        </div>

        {error !== null ? (
          <p role="alert" className="mb-4 rounded-2xl bg-white p-4 text-sm text-status-kasbon">
            {error}
          </p>
        ) : null}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          </div>
        ) : areas.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center">
            <MapPin className="mx-auto h-12 w-12 text-neutral-300" />
            <h3 className="mt-3 text-lg font-medium text-neutral-900">Belum ada wilayah</h3>
            <p className="mt-1 text-sm text-neutral-500">
              Tambah wilayah (RT) pertama untuk memulai pengaturan rute.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {areas.map((area) => (
              <div
                key={area.id}
                className="rounded-2xl bg-white p-4 shadow-sm border border-neutral-100"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10 text-brand">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-neutral-900">{area.name}</h3>
                      <p className="text-sm text-neutral-500">
                        {area.houses.length.toString()} rumah ·{' '}
                        {area.collectors.length > 0 ? (
                          <>
                            Petugas:{' '}
                            {area.collectors
                              .slice(0, 2)
                              .map((p) => p.collector.fullName)
                              .join(', ')}
                            {area.collectors.length > 2
                              ? `, +${(area.collectors.length - 2).toString()} lainnya`
                              : ''}
                          </>
                        ) : (
                          <span className="text-status-kasbon">Belum ada petugas</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        openEditModal(area)
                      }}
                      className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 transition"
                    >
                      <Edit className="h-4 w-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDeleteArea(area)
                      }}
                      disabled={deletingArea?.id === area.id}
                      className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-status-kasbon hover:bg-status-kasbon/10 transition disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigate(APP_PATHS.adminAreaRoute(area.id))
                      }}
                      className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand/10 transition"
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                      Atur Rute
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        openAssignModal(area)
                      }}
                      className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-50 transition"
                    >
                      <Users className="h-4 w-4" />
                      Tetapkan Petugas
                    </button>
                  </div>
                </div>
                {area.routeNotes ? (
                  <p className="mt-3 text-sm text-neutral-600 bg-neutral-50 rounded-xl p-3">
                    <strong className="text-neutral-900">Catatan Rute:</strong> {area.routeNotes}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {/* Create Area Modal */}
        {showCreateModal ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <h2 className="text-lg font-bold text-neutral-900">Tambah Wilayah</h2>
              <form onSubmit={handleCreateArea} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="create-name"
                    className="block text-sm font-medium text-neutral-700"
                  >
                    Nama Wilayah (mis. RT 01)
                  </label>
                  <input
                    id="create-name"
                    type="text"
                    value={createName}
                    onChange={(e) => {
                      setCreateName(e.target.value)
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                    maxLength={50}
                  />
                  {createError ? (
                    <p className="mt-1 text-sm text-status-kasbon">{createError}</p>
                  ) : null}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false)
                    }}
                    className="rounded-xl px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 transition"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {/* Edit Area Modal */}
        {editingArea ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <h2 className="text-lg font-bold text-neutral-900">Edit Wilayah</h2>
              <form onSubmit={handleUpdateArea} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="edit-name" className="block text-sm font-medium text-neutral-700">
                    Nama Wilayah
                  </label>
                  <input
                    id="edit-name"
                    type="text"
                    value={editName}
                    onChange={(e) => {
                      setEditName(e.target.value)
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                    maxLength={50}
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-route-notes"
                    className="block text-sm font-medium text-neutral-700"
                  >
                    Catatan Rute (opsional)
                  </label>
                  <textarea
                    id="edit-route-notes"
                    value={editRouteNotes}
                    onChange={(e) => {
                      setEditRouteNotes(e.target.value)
                    }}
                    rows={3}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                    placeholder="Catatan untuk petugas tentang urutan pengambilan, akses jalan, dll."
                  />
                </div>
                {editError ? <p className="text-sm text-status-kasbon">{editError}</p> : null}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingArea(null)
                    }}
                    className="rounded-xl px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 transition"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {/* Kelola Petugas Modal */}
        {assigningArea ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <h2 className="text-lg font-bold text-neutral-900">
                Kelola Petugas - {assigningArea.name}
              </h2>
              {assigningArea.collectors.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {assigningArea.collectors.map((pivot) => (
                    <li
                      key={pivot.collector.id}
                      className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2"
                    >
                      <span className="text-sm text-neutral-900">
                        {pivot.collector.fullName} · {pivot.collector.email}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          handleRemoveCollector(assigningArea, pivot.collector.id)
                        }}
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-status-kasbon hover:bg-status-kasbon/10 transition disabled:opacity-50"
                        disabled={removingCollectorId === pivot.collector.id}
                      >
                        <X className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-neutral-500">Belum ada petugas di wilayah ini.</p>
              )}
              <form onSubmit={handleAssignCollector} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="assign-collector"
                    className="block text-sm font-medium text-neutral-700"
                  >
                    Tambahkan Petugas Baru
                  </label>
                  <select
                    id="assign-collector"
                    value={assignCollectorId}
                    onChange={(e) => {
                      setAssignCollectorId(e.target.value)
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="">-- Pilih Petugas --</option>
                    {collectors
                      .filter((c) => !assigningArea.collectors.some((p) => p.collector.id === c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({c.email})
                        </option>
                      ))}
                  </select>
                  {assignError ? (
                    <p className="mt-1 text-sm text-status-kasbon">{assignError}</p>
                  ) : null}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAssigningArea(null)
                    }}
                    className="rounded-xl px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 transition"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={!assignCollectorId}
                    className="rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition disabled:opacity-50"
                  >
                    Tambahkan
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </section>

      <ConfirmModal
        isOpen={pendingDeleteArea !== null}
        title="Hapus Wilayah?"
        message="Apakah Anda yakin ingin menghapus wilayah ini?"
        variant="danger"
        onConfirm={() => {
          void confirmDeleteArea()
        }}
        onCancel={() => {
          setPendingDeleteArea(null)
        }}
      />
    </div>
  )
}
