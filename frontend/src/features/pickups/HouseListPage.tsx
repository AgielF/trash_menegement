import { useEffect, useState } from 'react'
import type { PickupRow } from '@/shared/db/db'
import { useAuthStore } from '@/features/auth/store'
import { fetchMySchedule, todayKey, type MyScheduleDay } from './service'
import { useHouseList } from './useHouseList'
import { HouseCard } from './HouseCard'
import { BackButton } from '@/shared/components/ui/BackButton'
import { SearchField } from '@/shared/components/ui/SearchField'
import { useNavigate } from 'react-router-dom'
import { APP_PATHS } from '@/config/routes'
import { SkipModal } from './components/SkipModal'
import { MyScheduleList } from './components/MyScheduleList'
import { useToast } from '@/shared/components/ui/toast-constants'
import { runUploadWorker } from '@/features/sync/service'
import {
  formatWibDateLabel,
  formatWibShortDateLabel,
  formatWibTime,
  getWibWeekdayLabel,
  nowWib,
} from '@/shared/lib/date'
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
  const navigate = useNavigate()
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
      <header className="rounded-b-3xl bg-brand px-5 pt-3 pb-4">
        <div className="flex items-center justify-between">
          <BackButton />
          <span className="text-[9px] font-bold tracking-wide text-white">BERSIHKU</span>
        </div>
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="CARI..."
          ariaLabel="Cari rumah"
          className="mt-2"
        />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4">
        {canAddHouse ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                void navigate(APP_PATHS.createHouse)
              }}
              className="rounded-full bg-card-green px-5 py-2.5 text-xs font-bold tracking-wide text-white shadow-sm focus-visible:ring-2 focus-visible:ring-action"
            >
              + Tambah Rumah
            </button>
          </div>
        ) : null}

        {/* Banner Kuning Penundaan Jadwal */}
        {isPostponed ? (
          <div
            role="status"
            className="rounded-2xl border border-yellow-400 bg-yellow-100 p-4 text-yellow-800 shadow-sm"
          >
            <div className="flex items-start gap-2.5">
              <span className="text-base" aria-hidden="true">
                ⚠️
              </span>
              <div className="flex-1">
                <p className="text-xs font-bold text-yellow-800">
                  Pengambilan sampah ditunda hari ini. Alasan:{' '}
                  {postponedReason !== null && postponedReason !== ''
                    ? postponedReason
                    : 'Penundaan jadwal oleh admin'}
                </p>
                <p className="mt-0.5 text-[11px] text-yellow-800">
                  {postponedTargetLabel !== null
                    ? `Dijadwalkan ulang ke ${postponedTargetLabel}. `
                    : ''}
                  {adminAdjustments.length > 0
                    ? `${adminAdjustments.length.toString()} rumah ditunda dan tidak dihitung dalam target hari ini.`
                    : 'Rumah pada jadwal hari ini tidak dihitung dalam target hari ini.'}
                </p>
              </div>
            </div>
          </div>
        ) : rescheduledToToday !== null ? (
          <div
            role="status"
            className="rounded-2xl border border-brand/30 bg-brand/10 p-4 text-neutral-800 shadow-sm"
          >
            <p className="text-xs font-bold text-brand">
              📅 Pengambilan pengganti hari ini
              {rescheduledFromLabel !== null ? ` (penundaan dari ${rescheduledFromLabel})` : ''}
            </p>
            {rescheduledToToday.reason !== null && rescheduledToToday.reason !== '' ? (
              <p className="mt-0.5 text-[11px] text-neutral-700">
                Alasan penundaan: {rescheduledToToday.reason}
              </p>
            ) : null}
          </div>
        ) : null}

        {offline ? (
          <p
            role="status"
            className="mx-auto w-fit rounded-full bg-white px-4 py-1 text-xs font-medium text-neutral-700 shadow-sm"
          >
            {pendingRecordIds.size > 0
              ? 'Offline — perubahan tersimpan lokal, menunggu sinkron'
              : 'Mode offline — menampilkan data lokal tersimpan'}
          </p>
        ) : null}

        {/* Jadwal Saya: ringkasan 7 hari ke depan */}
        <MyScheduleList days={scheduleDays} loading={scheduleLoading} />

        {isPostponed ? null : loading ? ( // hari ini ditunda → JANGAN render daftar rumah / HouseCard; banner tunggal di atas + Jadwal Saya.
          <p className="text-center text-xs text-neutral-500" aria-busy="true">
            Memuat…
          </p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-sm text-neutral-500">
            {hasTodayPickup ? (
              'Semua rumah sudah selesai diambil hari ini. Kerja bagus! 🎉'
            ) : (
              <>
                Hari ini bukan jadwal pengambilan sampah. Jadwal Anda berikutnya adalah hari{' '}
                {nextScheduleLabel ?? '—'}.
              </>
            )}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((row) => {
              const todaySkip = row.skips.find((skip) => skip.skipDate === today)
              const skippedToday = todaySkip !== undefined
              return (
                <HouseCard
                  key={row.id}
                  house={{
                    id: row.id,
                    ownerName: row.house.ownerName,
                    rt: row.house.rt,
                    gang: row.house.gang,
                    pickupStatus: row.pickupStatus,
                    paymentStatus: row.paymentStatus,
                    validationStatus: row.validationStatus,
                    rejectReason: row.currentSubmission?.rejectReason,
                    declaredBags: row.currentSubmission?.declaredBags,
                    skippedToday,
                    skipInfo:
                      todaySkip !== undefined
                        ? { reason: todaySkip.reason, createdAt: todaySkip.createdAt }
                        : undefined,
                    pendingSync: pendingRecordIds.has(row.id),
                    routeOrder: row.house.routeOrder,
                    // Tunggakan: dueDate < hari ini, belum diambil, dan rumah memang muncul hari ini.
                    isOverdue:
                      row.pickupStatus === 'belum_diambil' &&
                      row.dueDate.slice(0, 10) < today &&
                      row.dueDate.slice(0, 10) <= today,
                  }}
                  watermarkText={`${formatWibDateLabel(watermarkTime)} ${formatWibTime(watermarkTime)}\n${user?.fullName ?? 'Petugas'}\nRT ${row.house.rt} · ${row.house.ownerName}`}
                  sacksCount={sacksCount[row.id] ?? 0}
                  onSacksChange={setSacksForHouse}
                  onSavePickup={(houseId, jumlahKarung, photo) => {
                    void handleSavePickup(houseId, jumlahKarung, photo)
                  }}
                  onSkip={openSkipDialog}
                />
              )
            })}
          </div>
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
