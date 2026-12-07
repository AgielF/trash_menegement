import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
import { Logo } from '@/shared/components/ui/Logo'
import { PlaceholderAvatar } from '@/shared/components/ui/Placeholder'
import { useAuthStore } from '@/features/auth/store'
import { formatWibDateLabel, getTodayWib, toWibDateString } from '@/shared/lib/date'
import { LogOut, Plus, X, Calendar } from 'lucide-react'
import { APP_PATHS } from '@/config/routes'
import { toast } from '@/shared/components/ui/toast-constants'
import { ConfirmModal } from '@/shared/components/ui/ConfirmModal'
import { invalidateCache } from '@/shared/api/requestCache'
import { ApiError } from '@/shared/api/http'
import {
  fetchAreas,
  fetchScheduleAdjustments,
  createScheduleAdjustment,
  cancelScheduleAdjustment,
  type Area,
  type ScheduleAdjustment,
} from './api'

interface ReasonCategoryOption {
  value: 'cuaca' | 'libur' | 'lainnya'
  label: string
}

const REASON_CATEGORIES: readonly ReasonCategoryOption[] = [
  { value: 'cuaca', label: 'Cuaca Buruk' },
  { value: 'libur', label: 'Hari Libur' },
  { value: 'lainnya', label: 'Lainnya' },
]

interface ScheduleFormData {
  scope: 'all' | 'area'
  areaId: string
  originalDate: string
  newDate: string
  reasonCategory: 'cuaca' | 'libur' | 'lainnya'
  reasonText: string
}

export function AdminSchedulesPage(): React.ReactElement {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()
  const [adjustments, setAdjustments] = useState<readonly ScheduleAdjustment[]>([])
  const [areas, setAreas] = useState<readonly Area[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null)
  const [formData, setFormData] = useState<ScheduleFormData>({
    scope: 'all',
    areaId: '',
    originalDate: toWibDateString(getTodayWib()),
    newDate: toWibDateString(getTodayWib()),
    reasonCategory: 'cuaca',
    reasonText: '',
  })
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof ScheduleFormData, string>>>({})

  useEffect(() => {
    void Promise.all([fetchScheduleAdjustments(), fetchAreas()])
      .then(([adjustmentsData, areasData]) => {
        setAdjustments(adjustmentsData)
        setAreas(areasData)
        setError(null)
      })
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError && caught.status === 429
            ? 'Gagal memuat data. Harap tunggu sebentar.'
            : caught instanceof ApiError
              ? caught.message
              : 'Gagal memuat data penundaan.',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [refreshVersion])

  async function onLogout(): Promise<void> {
    await logout({ force: true })
    void navigate(APP_PATHS.login)
  }

  function validateForm(): boolean {
    const errors: Partial<Record<keyof ScheduleFormData, string>> = {}
    if (!formData.originalDate) {
      errors.originalDate = 'Tanggal asal wajib diisi'
    }
    if (!formData.newDate) {
      errors.newDate = 'Tanggal baru wajib diisi'
    }
    if (formData.originalDate && formData.newDate) {
      const orig = new Date(formData.originalDate)
      const nw = new Date(formData.newDate)
      const today = getTodayWib()
      if (orig < today) {
        errors.originalDate = 'Tanggal asal tidak boleh di masa lalu'
      }
      if (nw <= orig) {
        errors.newDate = 'Tanggal baru harus setelah tanggal asal'
      }
    }
    if (formData.scope === 'area' && !formData.areaId) {
      errors.areaId = 'Wilayah wajib dipilih untuk cakupan area'
    }
    if (!formData.reasonText.trim()) {
      errors.reasonText = 'Alasan wajib diisi'
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  function handleSubmit(e: React.SyntheticEvent): void {
    e.preventDefault()
    if (!validateForm()) return

    setCreating(true)
    createScheduleAdjustment({
      scope: formData.scope,
      areaId: formData.scope === 'area' ? formData.areaId : undefined,
      originalDate: formData.originalDate,
      newDate: formData.newDate,
      reasonCategory: formData.reasonCategory,
      reasonText: formData.reasonText.trim(),
    })
      .then(() => {
        toast('Jadwal pengambilan berhasil ditunda', 'success')
        setShowCreateModal(false)
        setFormData({
          scope: 'all',
          areaId: '',
          originalDate: toWibDateString(getTodayWib()),
          newDate: toWibDateString(getTodayWib()),
          reasonCategory: 'cuaca',
          reasonText: '',
        })
        invalidateCache('/admin/schedules')
        invalidateCache('/pickups/')
        setRefreshVersion((v) => v + 1)
      })
      .catch((caught: unknown) => {
        toast(
          caught instanceof ApiError ? caught.message : 'Gagal membuat penundaan jadwal',
          'error',
        )
      })
      .finally(() => {
        setCreating(false)
      })
  }

  function handleCancel(id: string): void {
    setCancelTargetId(id)
  }

  async function confirmCancelAdjustment(): Promise<void> {
    if (cancelTargetId === null) return
    const adjustmentId = cancelTargetId
    setCancelTargetId(null)
    try {
      await cancelScheduleAdjustment(adjustmentId)
      toast('Penundaan berhasil dibatalkan, rumah kembali ke jadwal normal', 'success')
      invalidateCache('/admin/schedules')
      invalidateCache('/pickups/')
      setRefreshVersion((v) => v + 1)
    } catch (caught: unknown) {
      toast(caught instanceof ApiError ? caught.message : 'Gagal membatalkan penundaan', 'error')
    }
  }

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  }

  function getScopeLabel(scope: string, areaName: string | null): string {
    if (scope === 'all') return 'Semua Wilayah'
    return `Area: ${areaName ?? '—'}`
  }

  function getReasonLabel(category: string): string {
    const found = REASON_CATEGORIES.find((r) => r.value === category)
    return found?.label ?? category
  }

  const today = getTodayWib()
  const activeAdjustments = adjustments.filter((a) => !a.cancelledAt)
  const pastAdjustments = adjustments.filter(
    (a) => a.cancelledAt !== null || new Date(a.originalDate) < today,
  )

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
                void onLogout()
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
          <h1 className="text-xl font-bold text-neutral-900">Penundaan Jadwal</h1>
          <button
            type="button"
            onClick={() => {
              setShowCreateModal(true)
              setFormData({
                scope: 'all',
                areaId: '',
                originalDate: toWibDateString(getTodayWib()),
                newDate: toWibDateString(getTodayWib()),
                reasonCategory: 'cuaca',
                reasonText: '',
              })
              setFormErrors({})
            }}
            className="flex items-center gap-2 rounded-2xl bg-brand px-4 py-2 text-white text-sm font-medium shadow-sm transition hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            Tunda Pengambilan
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
        ) : (
          <>
            {/* Active Adjustments */}
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-neutral-900 mb-3">
                Penundaan Aktif ({activeAdjustments.length.toString()})
              </h2>
              {activeAdjustments.length === 0 ? (
                <div className="rounded-2xl bg-white p-8 text-center">
                  <Calendar className="mx-auto h-12 w-12 text-neutral-300" />
                  <h3 className="mt-3 text-lg font-medium text-neutral-900">
                    Belum ada penundaan aktif
                  </h3>
                  <p className="mt-1 text-sm text-neutral-500">
                    Gunakan tombol &quot;Tunda Pengambilan&quot; untuk menunda jadwal hari ini atau
                    ke depan.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeAdjustments.map((adj) => (
                    <div
                      key={adj.id}
                      className="rounded-2xl bg-white p-4 shadow-sm border border-neutral-100"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                            <Calendar className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-neutral-900">
                              {getScopeLabel(adj.scope, adj.area?.name ?? null)}
                            </h3>
                            <p className="text-sm text-neutral-500">
                              Menggeser jadwal tanggal {formatDate(adj.originalDate)} ke tanggal{' '}
                              {formatDate(adj.newDate)} ·{' '}
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-medium">
                                {getReasonLabel(adj.reasonCategory)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              handleCancel(adj.id)
                            }}
                            className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition"
                          >
                            <X className="h-4 w-4" />
                            Batalkan
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 text-sm text-neutral-600">
                        <strong className="text-neutral-900">Alasan:</strong> {adj.reasonText}
                      </div>
                      <div className="mt-2 text-xs text-neutral-400">
                        Dibuat oleh {adj.creator.fullName} · {formatDate(adj.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Past Adjustments */}
            {pastAdjustments.length > 0 ? (
              <div>
                <h2 className="text-lg font-semibold text-neutral-900 mb-3">
                  Riwayat ({pastAdjustments.length.toString()})
                </h2>
                <div className="space-y-2">
                  {pastAdjustments.map((adj) => (
                    <div
                      key={adj.id}
                      className="rounded-2xl bg-white p-3 shadow-sm border border-neutral-100 opacity-70"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                            <Calendar className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium text-neutral-700">
                              {getScopeLabel(adj.scope, adj.area?.name ?? null)}
                            </p>
                            <p className="text-xs text-neutral-500">
                              Menggeser jadwal tanggal {formatDate(adj.originalDate)} ke tanggal{' '}
                              {formatDate(adj.newDate)} ·{' '}
                              <span className="px-1.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-xs">
                                {getReasonLabel(adj.reasonCategory)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-neutral-400">
                          {adj.cancelledAt ? (
                            <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-600 font-medium">
                              Dibatalkan
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 font-medium">
                              Selesai
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}

        {/* Create Modal */}
        {showCreateModal ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
              <h2 className="text-lg font-bold text-neutral-900">Tunda Pengambilan Sampah</h2>
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="scope" className="block text-sm font-medium text-neutral-700">
                    Cakupan
                  </label>
                  <select
                    id="scope"
                    value={formData.scope}
                    onChange={(e) => {
                      setFormData((prev) => ({
                        ...prev,
                        scope: e.target.value as 'all' | 'area',
                      }))
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="all">Semua Wilayah</option>
                    <option value="area">Per Wilayah Tertentu</option>
                  </select>
                </div>

                {formData.scope === 'area' ? (
                  <div>
                    <label htmlFor="areaId" className="block text-sm font-medium text-neutral-700">
                      Pilih Wilayah
                    </label>
                    <select
                      id="areaId"
                      value={formData.areaId}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, areaId: e.target.value }))
                      }}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                    >
                      <option value="">-- Pilih Wilayah --</option>
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.areaId ? (
                      <p className="mt-1 text-sm text-status-kasbon">{formErrors.areaId}</p>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="originalDate"
                    className="block text-sm font-medium text-neutral-700"
                  >
                    Tanggal yang Ditunda (Tanggal Asal)
                  </label>
                  <input
                    id="originalDate"
                    type="date"
                    value={formData.originalDate}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, originalDate: e.target.value }))
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  {formErrors.originalDate ? (
                    <p className="mt-1 text-sm text-status-kasbon">{formErrors.originalDate}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="newDate" className="block text-sm font-medium text-neutral-700">
                    Dijadwalkan Ulang Pada (Tanggal Baru)
                  </label>
                  <input
                    id="newDate"
                    type="date"
                    value={formData.newDate}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, newDate: e.target.value }))
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  {formErrors.newDate ? (
                    <p className="mt-1 text-sm text-status-kasbon">{formErrors.newDate}</p>
                  ) : null}
                  {formData.originalDate &&
                  formData.newDate &&
                  new Date(formData.newDate) > new Date(formData.originalDate) ? (
                    <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800">
                      Menggeser jadwal tanggal {formatDate(formData.originalDate)} ke tanggal{' '}
                      {formatDate(formData.newDate)}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="reasonCategory"
                    className="block text-sm font-medium text-neutral-700"
                  >
                    Kategori Alasan
                  </label>
                  <select
                    id="reasonCategory"
                    value={formData.reasonCategory}
                    onChange={(e) => {
                      setFormData((prev) => ({
                        ...prev,
                        reasonCategory: e.target.value as 'cuaca' | 'libur' | 'lainnya',
                      }))
                    }}
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    {REASON_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reasonText"
                    className="block text-sm font-medium text-neutral-700"
                  >
                    Alasan Lengkap
                  </label>
                  <textarea
                    id="reasonText"
                    value={formData.reasonText}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, reasonText: e.target.value }))
                    }}
                    rows={3}
                    placeholder="Contoh: Hujan lebat disertai angin kencang sehingga pengambilan diundur ke hari Sabtu."
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  {formErrors.reasonText ? (
                    <p className="mt-1 text-sm text-status-kasbon">{formErrors.reasonText}</p>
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
                    disabled={creating}
                    className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 transition disabled:opacity-50"
                  >
                    {creating ? 'Menyimpan...' : 'Simpan Penundaan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </section>

      <ConfirmModal
        isOpen={cancelTargetId !== null}
        title="Batalkan Penundaan?"
        message="Batalkan penundaan ini? Rumah akan kembali ke jadwal normal."
        confirmLabel="Batalkan"
        variant="danger"
        onConfirm={() => {
          void confirmCancelAdjustment()
        }}
        onCancel={() => {
          setCancelTargetId(null)
        }}
      />
    </div>
  )
}
