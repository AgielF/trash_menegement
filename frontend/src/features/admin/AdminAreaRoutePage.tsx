import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
import { Button } from '@/shared/components/ui/Button'
import { Logo } from '@/shared/components/ui/Logo'
import { PlaceholderAvatar } from '@/shared/components/ui/Placeholder'
import { useAuthStore } from '@/features/auth/store'
import { formatWibDateLabel, getTodayWib } from '@/shared/lib/date'
import { LogOut, ChevronUp, ChevronDown, Save, ArrowLeft } from 'lucide-react'
import { APP_PATHS } from '@/config/routes'
import { toast } from '@/shared/components/ui/toast-constants'
import { invalidateCache } from '@/shared/api/requestCache'
import { ApiError } from '@/shared/api/http'
import { fetchAreaRoute, saveRoute, type AreaRoute } from './api'

export function AdminAreaRoutePage(): React.ReactElement {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()
  const { areaId } = useParams<{ areaId: string }>()
  const [area, setArea] = useState<AreaRoute | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [routeNotes, setRouteNotes] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)

  const sortedHouses = area?.houses
    ? [...area.houses].sort((a, b) => {
        const orderA = a.routeOrder ?? Number.MAX_SAFE_INTEGER
        const orderB = b.routeOrder ?? Number.MAX_SAFE_INTEGER
        return orderA - orderB
      })
    : []

  useEffect(() => {
    if (!areaId) return
    void fetchAreaRoute(areaId)
      .then((areaData) => {
        setArea(areaData)
        setRouteNotes(areaData.routeNotes ?? '')
        setError(null)
      })
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError && caught.status === 429
            ? 'Gagal memuat data. Harap tunggu sebentar.'
            : caught instanceof ApiError
              ? caught.message
              : 'Gagal memuat data rute.',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [areaId, refreshVersion])

  async function onLogout(): Promise<void> {
    await logout({ force: true })
    void navigate(APP_PATHS.login)
  }

  function moveHouse(index: number, direction: 'up' | 'down'): void {
    if (!area) return
    const newHouses = [...sortedHouses]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= newHouses.length) return
    const houseA = newHouses[index]
    const houseB = newHouses[targetIndex]
    if (!houseA || !houseB) return
    newHouses[index] = houseB
    newHouses[targetIndex] = houseA
    // Update routeOrder in the state
    const updatedHouses = newHouses.map((h, i) => ({
      ...h,
      routeOrder: i + 1,
    }))
    setArea((prev) => (prev ? { ...prev, houses: updatedHouses } : null))
  }

  async function handleSave(): Promise<void> {
    if (!area) return
    setSaving(true)
    try {
      const orderedHouseIds = sortedHouses.map((h) => h.id)
      await saveRoute(area.id, {
        orderedHouseIds,
        routeNotes: routeNotes.trim() ? routeNotes.trim() : null,
      })
      toast('Urutan rute berhasil disimpan', 'success')
      invalidateCache('/admin/areas')
      setRefreshVersion((v) => v + 1)
    } catch (caught: unknown) {
      toast(caught instanceof ApiError ? caught.message : 'Gagal menyimpan rute', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] bg-surface pb-6">
      <CurvedHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigate(APP_PATHS.adminAreas)
              }}
              aria-label="Kembali"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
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
          <h1 className="text-xl font-bold text-neutral-900">Atur Rute: {area?.name ?? ''}</h1>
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
        ) : area ? (
          <>
            <div className="mb-4 rounded-2xl bg-white p-4 shadow-sm border border-neutral-100">
              <label
                htmlFor="route-notes"
                className="block text-sm font-medium text-neutral-700 mb-2"
              >
                Catatan Rute (opsional)
              </label>
              <textarea
                id="route-notes"
                value={routeNotes}
                onChange={(e) => {
                  setRouteNotes(e.target.value)
                }}
                rows={2}
                className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="Catatan untuk petugas tentang urutan pengambilan, akses jalan, dll."
              />
            </div>

            {sortedHouses.length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center space-y-4">
                <p className="text-neutral-500">Belum ada rumah di wilayah ini</p>
                <div className="flex justify-center">
                  <Button
                    label="Tambah Rumah ke RT Ini"
                    variant="pill-green"
                    onClick={() => {
                      void navigate(`${APP_PATHS.createHouse}?areaId=${area.id}`)
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {sortedHouses.map((house, index) => (
                  <div
                    key={house.id}
                    className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm border border-neutral-100"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 font-mono text-lg font-bold">
                      {(index + 1).toString()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-neutral-900 truncate">{house.ownerName}</p>
                      <p className="text-xs text-neutral-500">
                        RT {house.rt} · {house.gang}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          moveHouse(index, 'up')
                        }}
                        disabled={index === 0}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 hover:bg-brand/10 hover:text-brand transition disabled:opacity-30 disabled:cursor-not-allowed"
                        aria-label="Naikkan urutan"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          moveHouse(index, 'down')
                        }}
                        disabled={index === sortedHouses.length - 1}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 hover:bg-brand/10 hover:text-brand transition disabled:opacity-30 disabled:cursor-not-allowed"
                        aria-label="Turunkan urutan"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  void handleSave()
                }}
                disabled={saving}
                className="flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-white font-medium shadow-sm transition hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Menyimpan...' : 'Simpan Rute'}
              </button>
            </div>
          </>
        ) : null}
      </section>
    </div>
  )
}
