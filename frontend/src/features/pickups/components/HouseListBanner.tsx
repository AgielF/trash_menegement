import type { MyScheduleDay } from '../service'

export function HouseListBanner({
  isPostponed,
  postponedReason,
  postponedTargetLabel,
  adminAdjustmentsCount,
  rescheduledToToday,
  rescheduledFromLabel,
}: {
  isPostponed: boolean
  postponedReason: string | null
  postponedTargetLabel: string | null
  adminAdjustmentsCount: number
  rescheduledToToday: MyScheduleDay | null
  rescheduledFromLabel: string | null
}): React.ReactElement | null {
  if (isPostponed) {
    return (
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
              {adminAdjustmentsCount > 0
                ? `${adminAdjustmentsCount.toString()} rumah ditunda dan tidak dihitung dalam target hari ini.`
                : 'Rumah pada jadwal hari ini tidak dihitung dalam target hari ini.'}
            </p>
          </div>
        </div>
      </div>
    )
  }
  if (rescheduledToToday !== null) {
    return (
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
    )
  }
  return null
}
