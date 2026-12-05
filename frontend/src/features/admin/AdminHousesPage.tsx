import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { Dialog } from '@/shared/components/ui/Dialog'
import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
import { fetchAdminHouses, fetchAreas, type AdminHouse, type Area } from './api'
import { useNavigate } from 'react-router-dom'
import { formatWibDateLabel, WEEKDAY_LABELS } from '@/shared/lib/date'
import { deleteHouse } from '@/features/houses/api'
import { APP_PATHS } from '@/config/routes'

function formatDate(value: string | null): string {
  return value === null ? 'Belum dijadwalkan' : formatWibDateLabel(new Date(value))
}

function formatRtLabel(rt: string): string {
  const trimmed = rt.trim()
  return trimmed.startsWith('RT') ? trimmed : `RT ${trimmed}`
}

function formatCollectors(house: AdminHouse): string {
  const fromArea = (house.area?.collectors ?? []).map((p) => p.collector.fullName)
  const names = fromArea.length > 0 ? fromArea : house.collector ? [house.collector.fullName] : []
  if (names.length === 0) return 'Petugas: Belum ada petugas'
  const displayed = names.slice(0, 2).join(', ')
  const suffix = names.length > 2 ? `, +${(names.length - 2).toString()} lainnya` : ''
  return `Petugas: ${displayed}${suffix}`
}

export function AdminHousesPage(): React.ReactElement {
  const navigate = useNavigate()
  const [houses, setHouses] = useState<readonly AdminHouse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedAreaId, setSelectedAreaId] = useState('')
  const [areas, setAreas] = useState<readonly Area[]>([])
  const [busyHouseId, setBusyHouseId] = useState<string | null>(null)
  const [houseToDelete, setHouseToDelete] = useState<AdminHouse | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const fetchHousesAndAreas = useCallback((): void => {
    void Promise.all([fetchAdminHouses(), fetchAreas()])
      .then(([housesData, areasData]) => {
        setHouses(housesData)
        setAreas(areasData)
      })
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError && caught.status === 429
            ? 'Gagal memuat data. Harap tunggu sebentar.'
            : caught instanceof ApiError
              ? caught.message
              : 'Gagal memuat daftar rumah.',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    fetchHousesAndAreas()
  }, [fetchHousesAndAreas, refreshVersion])

  async function confirmDeleteHouse(): Promise<void> {
    if (houseToDelete === null) return
    setBusyHouseId(houseToDelete.id)
    setDeleteError(null)
    try {
      await deleteHouse(houseToDelete.id)
      setHouseToDelete(null)
      setRefreshVersion((version) => version + 1)
    } catch (caught: unknown) {
      setDeleteError(caught instanceof ApiError ? caught.message : 'Gagal menghapus rumah.')
    } finally {
      setBusyHouseId(null)
    }
  }

  const filteredHouses =
    selectedAreaId === '' ? houses : houses.filter((house) => house.areaId === selectedAreaId)

  function houseActive(house: AdminHouse): boolean {
    return house.isActive && house.deletedAt === null
  }

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-surface pb-6">
      <CurvedHeader>
        <p className="text-[10px] font-bold tracking-widest text-white/80">MANAJEMEN ADMIN</p>
        <h1 className="mt-1 text-lg font-bold">Daftar Rumah &amp; Jadwal</h1>
        <p className="text-xs">Semua rumah beserta petugas dan jadwal jatuh tempo.</p>
      </CurvedHeader>

      <section className="relative -mt-7 rounded-tl-[3rem] bg-surface px-4 pt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium text-neutral-600">
              {loading ? 'Memuat data…' : `${filteredHouses.length.toString()} rumah`}
            </p>
            <select
              aria-label="Filter RT"
              value={selectedAreaId}
              onChange={(e) => {
                setSelectedAreaId(e.target.value)
              }}
              className="h-9 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-700 focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              <option value="">Semua RT</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>
          <Button
            label="+ Tambah Rumah"
            variant="pill-green"
            onClick={() => {
              void navigate(APP_PATHS.createHouse)
            }}
          />
        </div>

        {error !== null ? (
          <p role="alert" className="rounded-2xl bg-white p-4 text-sm text-status-kasbon">
            {error}
          </p>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-neutral-500" aria-busy="true">
            Memuat daftar rumah…
          </p>
        ) : filteredHouses.length === 0 ? (
          <div className="rounded-2xl bg-white p-5 text-center shadow-sm">
            <p className="text-sm text-neutral-600">Belum ada rumah terdaftar.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-sm md:block">
              <table className="w-full min-w-190 border-collapse text-left text-xs">
                <thead className="bg-brand/10 text-neutral-700">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Nama Pemilik
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      RT / Gang
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Petugas
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Tarif Pengambilan
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Jatuh Tempo
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHouses.map((house) => {
                    const active = houseActive(house)
                    return (
                      <tr key={house.id} className="border-t border-neutral-100 align-top">
                        <td className="px-4 py-3 font-semibold text-neutral-900">
                          {house.ownerName || '(Tanpa Nama)'}
                        </td>
                        <td className="px-4 py-3 text-neutral-700">
                          <span className="block">{formatRtLabel(house.rt)}</span>
                          <span className="text-neutral-500">{house.gang}</span>
                        </td>
                        <td className="px-4 py-3 text-neutral-700">
                          <span className="block font-medium">{formatCollectors(house)}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-neutral-700">
                          Rp 5.000 / karung
                        </td>
                        <td className="px-4 py-3 text-neutral-700">
                          <span className="block">{formatDate(house.nextDueDate)}</span>
                          <span className="text-neutral-500">
                            Setiap {WEEKDAY_LABELS[house.pickupDay] ?? 'Sabtu'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 font-bold ${
                              active ? 'bg-brand/10 text-brand' : 'bg-neutral-100 text-neutral-500'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                void navigate(APP_PATHS.editHouse(house.id))
                              }}
                              className="rounded-full bg-brand/10 px-3 py-1.5 font-bold text-brand focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50"
                              disabled={busyHouseId === house.id}
                            >
                              Edit
                            </button>
                            <Button
                              label="Hapus"
                              variant="destructive"
                              className="px-3 py-1.5 text-xs font-bold tracking-normal normal-case"
                              disabled={busyHouseId === house.id}
                              onClick={() => {
                                setDeleteError(null)
                                setHouseToDelete(house)
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="md:hidden space-y-3">
              {filteredHouses.map((house) => (
                <div
                  key={house.id}
                  className="rounded-2xl bg-white p-4 shadow-sm border border-neutral-100"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-neutral-900">
                        {house.ownerName || '(Tanpa Nama)'}
                      </p>
                      <p className="text-sm text-neutral-700">
                        {formatRtLabel(house.rt)} · {house.gang}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void navigate(APP_PATHS.editHouse(house.id))
                        }}
                        disabled={busyHouseId === house.id}
                        className="rounded-full bg-brand/10 px-3 py-1.5 font-bold text-brand focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <Button
                        label="Hapus"
                        variant="destructive"
                        disabled={busyHouseId === house.id}
                        onClick={() => {
                          setDeleteError(null)
                          setHouseToDelete(house)
                        }}
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-neutral-600">{formatCollectors(house)}</p>
                  <p className="text-sm text-neutral-700">Rp 5.000 / karung</p>
                  <p className="text-sm text-neutral-700">
                    {formatDate(house.nextDueDate)} · Setiap{' '}
                    {WEEKDAY_LABELS[house.pickupDay] ?? 'Sabtu'}
                  </p>
                  <span
                    className={`inline-flex mt-2 rounded-full px-3 py-1 font-bold ${
                      houseActive(house)
                        ? 'bg-brand/10 text-brand'
                        : 'bg-neutral-100 text-neutral-500'
                    }`}
                  >
                    {houseActive(house) ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {houseToDelete !== null ? (
        <Dialog
          title="Konfirmasi Hapus"
          subtitle={`Nonaktifkan rumah milik ${houseToDelete.ownerName || '(Tanpa Nama)'}?`}
          onClose={() => {
            setHouseToDelete(null)
          }}
          error={deleteError}
        >
          <div className="space-y-4">
            <p className="text-sm text-neutral-600">
              Data riwayat tetap tersimpan di sistem, namun rumah ini tidak akan dijadwalkan lagi
              untuk pengambilan rutin.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                label="Batal"
                variant="pill-green"
                className="bg-neutral-200! text-neutral-700!"
                onClick={() => {
                  setHouseToDelete(null)
                }}
              />
              <Button
                label={busyHouseId === houseToDelete.id ? 'Memproses…' : 'Hapus'}
                variant="destructive"
                loading={busyHouseId === houseToDelete.id}
                onClick={() => {
                  void confirmDeleteHouse()
                }}
              />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}
