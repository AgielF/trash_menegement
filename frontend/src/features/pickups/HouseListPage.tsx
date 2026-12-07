import { useEffect, useState } from 'react'
import type { PickupRow } from '@/shared/db/db'
import { useAuthStore } from '@/features/auth/store'
import { fetchMySchedule, todayKey, type MyScheduleDay } from './service'
import { useHouseList } from './useHouseList'
import { HouseListAddHouse } from './components/HouseListAddHouse'
import { HouseListBanner } from './components/HouseListBanner'
import { HouseListContent } from './components/HouseListContent'
import { HouseListEmpty } from './components/HouseListEmpty'
import { HouseListHeader } from './components/HouseListHeader'
import { HouseListOffline } from './components/HouseListOffline'
import { SkipModal } from './components/SkipModal'
import { MyScheduleList } from './components/MyScheduleList'
import { useToast } from '@/shared/components/ui/toast-constants'
import { runUploadWorker } from '@/features/sync/service'
import { formatWibShortDateLabel, getWibWeekdayLabel, nowWib } from '@/shared/lib/date'
import type { ProcessedImage } from './imageProcessor'

/**
 * F6/F7/F8 — Daftar Rumah petugas:
 * - Data: GET /pickups/today (kontrak resmi) dipakai
 *   saat daring; respons di-cache ke Dexie. Saat offline → dibaca dari Dexie.
 * - Urutan rute: data rumah diurutkan berdasarkan `routeOrder` dari backend.
 * - Banner penundaan: jika ada rumah yang ditunda admin hari ini, tampilkan banner peringatan.
 * - Filter progres: rumah yang ditunda admin dikecualikan dari daftar aktif.
 * - Kartu: warna status dari config/status.ts (abu/hijau/merah/kuning/koral).
 * - F7: stepper karung inline di kartu → "Simpan Pengambilan" → PATCH /pickups/:id/pickup.
 * - F8: tombol Skip pada kartu belum diambil → dialog alasan wajib →
 *   POST /pickups/:id/skip. Keduanya offline-first (Dexie + outbox).
 */
export function HouseListPage(): React.ReactElement {
  const user = useAuthStore((state) => state.user)
  const canAddHouse = user?.roles.includes('admin') === true
  const {
    filtered,
    adminAdjustments,
    pendingRecordIds,
    query,
    setQuery,
    loading,
    offline,
    refresh,
    savePickupWithSubmission,
    skipPickup,
  } = useHouseList()
  const [scheduleDays, setScheduleDays] = useState<readonly MyScheduleDay[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(true)
  const [skipRecord, setSkipRecord] = useState<PickupRow | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [sacksCount, setSacksCount] = useState<Record<string, number>>({})
  const { showToast } = useToast()

  function setSacksForHouse(houseId: string, count: number): void {
    const safe = Number.isSafeInteger(count) && count > 0 ? count : 0
    setSacksCount((prev) => ({ ...prev, [houseId]: safe }))
  }

  function openSkipDialog(houseId: string): void {
    const row = filtered.find((r) => r.id === houseId)
    if (row === undefined) return
    setDialogError(null)
    setSkipRecord(row)
  }

  async function handleSavePickup(
    houseId: string,
    passedCount: number,
    photo: ProcessedImage,
  ): Promise<void> {
    const row = filtered.find((r) => r.id === houseId)
    if (row === undefined) return
    // Pakai nilai stepper terbaru dari state, bukan default 0.
    const jumlahKarung = sacksCount[houseId] ?? passedCount
    if (!Number.isSafeInteger(jumlahKarung) || jumlahKarung <= 0) return
    try {
      await savePickupWithSubmission(row, jumlahKarung, photo)
      void runUploadWorker()
      setSacksCount((prev) => ({ ...prev, [houseId]: 0 }))
      await refresh()
      showToast('Pengambilan menunggu validasi admin.', 'success')
    } catch (caught: unknown) {
      showToast(caught instanceof Error ? caught.message : 'Gagal menyimpan.', 'error')
    }
  }

  const today = todayKey()
  const firstAdjustmentSkip = adminAdjustments[0]?.skips.find((s) => s.skipDate === today)
  const delayReason = firstAdjustmentSkip?.reason.replace(/^Ditunda admin:\s*/, '') ?? ''
  useEffect(() => {
    const cancelled = { value: false }
    void fetchMySchedule()
      .then((days) => {
        if (!cancelled.value) setScheduleDays(days)
      })
      .catch(() => {
        if (!cancelled.value) setScheduleDays([])
      })
      .finally(() => {
        if (!cancelled.value) setScheduleLoading(false)
      })
    return () => {
      cancelled.value = true
    }
  }, [today])

  const postponedFromToday = scheduleDays.find((day) => day.originalDate === today) ?? null
  const rescheduledToToday =
    scheduleDays.find((day) => day.date === today && day.isPostponed) ?? null

  // Hari ini ditunda apabila jadwal asal hari ini digeser ke tanggal lain,
  // atau (fallback offline) daftar penundaan hari ini ada sementara scheduleDays kosong.
  const isPostponed =
    postponedFromToday !== null || (scheduleDays.length === 0 && adminAdjustments.length > 0)
  const postponedReason = postponedFromToday?.reason ?? (delayReason !== '' ? delayReason : null)
  // Hari ini ada tugas pengambilan? (jadwal normal hari ini atau pengganti).
  const todaySchedule = scheduleDays.find((day) => day.date === today) ?? null
  const hasTodayPickup =
    (todaySchedule !== null && todaySchedule.totalHouses > 0) || rescheduledToToday !== null
  // Jika bukan hari pengambilan, cari jadwal terdekat berikutnya.
  const nextSchedule = scheduleDays.find(
    (day) => day.date > today && day.totalHouses > 0 && !day.isPostponed,
  )
  const nextScheduleLabel =
    nextSchedule !== undefined
      ? formatWibShortDateLabel(new Date(`${nextSchedule.date}T00:00:00.000Z`))
      : null
  const postponedTargetLabel =
    postponedFromToday !== null
      ? formatWibShortDateLabel(new Date(`${postponedFromToday.date}T00:00:00.000Z`))
      : null
  const rescheduledFromLabel =
    rescheduledToToday?.originalDate !== null && rescheduledToToday?.originalDate !== undefined
      ? getWibWeekdayLabel(new Date(`${rescheduledToToday.originalDate}T00:00:00.000Z`))
      : null
  const watermarkTime = nowWib()

  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] bg-surface">
      <HouseListHeader query={query} onQueryChange={setQuery} />

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4">
        {canAddHouse ? <HouseListAddHouse /> : null}

        {/* Banner Kuning Penundaan Jadwal */}
        <HouseListBanner
          isPostponed={isPostponed}
          postponedReason={postponedReason}
          postponedTargetLabel={postponedTargetLabel}
          adminAdjustmentsCount={adminAdjustments.length}
          rescheduledToToday={rescheduledToToday}
          rescheduledFromLabel={rescheduledFromLabel}
        />

        {offline ? <HouseListOffline pendingSync={pendingRecordIds.size > 0} /> : null}

        {/* Jadwal Saya: ringkasan 7 hari ke depan */}
        <MyScheduleList days={scheduleDays} loading={scheduleLoading} />

        {isPostponed ? null : loading ? ( // hari ini ditunda → JANGAN render daftar rumah / HouseCard; banner tunggal di atas + Jadwal Saya.
          <p className="text-center text-xs text-neutral-500" aria-busy="true">
            Memuat…
          </p>
        ) : filtered.length === 0 ? (
          <HouseListEmpty hasTodayPickup={hasTodayPickup} nextScheduleLabel={nextScheduleLabel} />
        ) : (
          <HouseListContent
            rows={filtered}
            today={today}
            pendingRecordIds={pendingRecordIds}
            watermarkTime={watermarkTime}
            watermarkUserName={user?.fullName ?? 'Petugas'}
            sacksCount={sacksCount}
            onSacksChange={setSacksForHouse}
            onSavePickup={(houseId, jumlahKarung, photo) => {
              void handleSavePickup(houseId, jumlahKarung, photo)
            }}
            onSkip={openSkipDialog}
          />
        )}
      </main>

      {skipRecord !== null ? (
        <SkipModal
          key={`skip-${skipRecord.id}`}
          record={skipRecord}
          skipPickup={skipPickup}
          onClose={() => {
            setSkipRecord(null)
          }}
          onDone={() => {
            void refresh()
          }}
          onErrorSetter={setDialogError}
          error={dialogError}
        />
      ) : null}
    </div>
  )
}
