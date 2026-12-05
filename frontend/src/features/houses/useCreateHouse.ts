import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api/http'
import { useAuthStore } from '@/features/auth/store'
import { fetchAdminHouses, fetchAreas, type Area } from '@/features/admin/api'
import { getTodayWib, toWibDateString } from '@/shared/lib/date'
import { createHouse, updateHouse } from './api'

export interface HouseFormValues {
  ownerName: string
  rt: string
  gang: string
  addressNote: string
  pickupDay: string
  intervalDays: string
  nextDueDate: string
  areaId: string
}

const INITIAL_FORM: HouseFormValues = {
  ownerName: '',
  rt: '',
  gang: '',
  addressNote: '',
  pickupDay: '6',
  intervalDays: '7',
  nextDueDate: toWibDateString(getTodayWib()),
  areaId: '',
}

export function useCreateHouse(
  houseId?: string,
  areaId?: string,
): {
  form: HouseFormValues
  update: <K extends keyof HouseFormValues>(key: K, value: HouseFormValues[K]) => void
  areas: readonly Area[]
  isAdmin: boolean
  loading: boolean
  busy: boolean
  error: string | null
  submit: () => Promise<boolean>
} {
  const user = useAuthStore((state) => state.user)
  const isAdmin = user?.roles.includes('admin') === true
  const [form, setForm] = useState<HouseFormValues>(INITIAL_FORM)
  const [areas, setAreas] = useState<readonly Area[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const cancelled = { value: false }
    void (async () => {
      try {
        if (isAdmin) {
          // Dropdown RT: muat daftar Area (Wilayah & Rute) untuk form Tambah Rumah
          const areasData = await fetchAreas()
          if (!cancelled.value) setAreas(areasData)

          // Shortcut dari Atur Rute: pra-isi RT secara otomatis saat membuat rumah baru
          if (houseId === undefined && areaId !== undefined) {
            const area = areasData.find((item) => item.id === areaId)
            if (area !== undefined) {
              setForm((current) =>
                current.areaId === '' && current.rt === ''
                  ? { ...current, rt: area.name, areaId: area.id }
                  : current,
              )
            }
          }

          if (houseId !== undefined) {
            const houses = await fetchAdminHouses()
            const house = houses.find((item) => item.id === houseId)
            if (house === undefined) {
              setError('Rumah tidak ditemukan atau sudah dinonaktifkan.')
            } else {
              setForm({
                ownerName: house.ownerName,
                rt: house.rt,
                gang: house.gang,
                addressNote: house.addressNote ?? '',
                pickupDay: String(house.pickupDay),
                intervalDays: String(house.intervalDays),
                nextDueDate: house.nextDueDate?.slice(0, 10) ?? '',
                areaId: house.areaId ?? '',
              })
            }
          }
        }
      } catch (caught: unknown) {
        if (!cancelled.value) {
          setError(
            caught instanceof ApiError && caught.status === 429
              ? 'Gagal memuat data. Harap tunggu sebentar.'
              : caught instanceof ApiError
                ? caught.message
                : 'Gagal memuat data rumah.',
          )
        }
      } finally {
        if (!cancelled.value) setLoading(false)
      }
    })()
    return () => {
      cancelled.value = true
    }
  }, [areaId, houseId, isAdmin])

  function update<K extends keyof HouseFormValues>(key: K, value: HouseFormValues[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(): Promise<boolean> {
    setBusy(true)
    setError(null)
    // Nama pemilik wajib; jangan kirim request dengan kosong.
    if (form.ownerName.trim() === '') {
      setError('Nama pemilik tidak boleh kosong')
      setBusy(false)
      return false
    }
    const intervalDays = Number(form.intervalDays)
    if (!Number.isInteger(intervalDays) || intervalDays < 1) {
      setError('Interval harus bilangan bulat minimal 1 hari.')
      setBusy(false)
      return false
    }
    try {
      const body = {
        ownerName: form.ownerName.trim(),
        rt: form.rt.trim(),
        gang: form.gang.trim(),
        addressNote: form.addressNote.trim() || undefined,
        pickupDay: Number(form.pickupDay),
        intervalDays,
        nextDueDate: form.nextDueDate,
        ...(form.areaId !== '' ? { areaId: form.areaId } : {}),
      }
      if (houseId !== undefined) {
        await updateHouse(houseId, body)
      } else {
        await createHouse(body)
      }
      return true
    } catch (caught: unknown) {
      setError(caught instanceof ApiError ? caught.message : 'Gagal menyimpan data rumah.')
      return false
    } finally {
      setBusy(false)
    }
  }

  return { form, update, areas, isAdmin, loading, busy, error, submit }
}
