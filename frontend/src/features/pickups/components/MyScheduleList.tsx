import type { MyScheduleDay } from '../service'
import { formatWibShortDateLabel, getWibWeekdayLabel } from '@/shared/lib/date'

interface MyScheduleListProps {
  days: readonly MyScheduleDay[]
  loading: boolean
}

/** "Jadwal Saya" — presentasi data jadwal mingguan yang dimuat oleh HouseListPage. */
export function MyScheduleList({ days, loading }: MyScheduleListProps): React.ReactElement {
  return (
    <section
      className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"
      aria-label="Jadwal Saya"
    >
      <h2 className="text-sm font-bold text-neutral-900">Jadwal Saya</h2>
      <p className="mt-0.5 text-[11px] text-neutral-500">4 minggu ke depan</p>
      {loading ? (
        <p className="mt-2 text-xs text-neutral-500" aria-busy="true">
          Memuat…
        </p>
      ) : days.length === 0 ? (
        <p className="mt-2 text-xs text-neutral-500">Belum ada jadwal.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {days.map((day) => {
            const dateLabel = formatWibShortDateLabel(new Date(`${day.date}T00:00:00.000Z`))
            const originalWeekday =
              day.originalDate !== null
                ? getWibWeekdayLabel(new Date(`${day.originalDate}T00:00:00.000Z`))
                : null
            return (
              <li
                key={`${day.date}|${day.originalDate ?? ''}`}
                className={`flex flex-wrap items-center justify-between gap-1 rounded-lg px-3 py-2 text-xs ${
                  day.isPostponed ? 'bg-amber-50 text-amber-900' : 'bg-neutral-50 text-neutral-800'
                }`}
              >
                <span className="font-semibold">
                  📅 {dateLabel}
                  {day.isPostponed && originalWeekday !== null
                    ? ` (Penundaan dari ${originalWeekday})`
                    : ''}{' '}
                  · {String(day.totalHouses)} Rumah
                </span>
                <span className={day.isPostponed ? 'text-amber-700' : 'text-neutral-500'}>
                  {day.isPostponed
                    ? `Ditunda${day.reason !== null ? ` · ${day.reason}` : ''}`
                    : 'Normal'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
