import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { MyScheduleDay } from '../service'
import { formatWibShortDateLabel, getWibWeekdayLabel } from '@/shared/lib/date'

interface MyScheduleListProps {
  days: readonly MyScheduleDay[]
  loading: boolean
}

/** "Jadwal Saya" — accordion: klik tanggal → daftar rumah (ownerName, RT, Gang). */
export function MyScheduleList({ days, loading }: MyScheduleListProps): React.ReactElement {
  const [expandedDate, setExpandedDate] = useState<string | null>(null)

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
            const key = `${day.date}|${day.originalDate ?? ''}`
            const dateLabel = formatWibShortDateLabel(new Date(`${day.date}T00:00:00.000Z`))
            const originalWeekday =
              day.originalDate !== null
                ? getWibWeekdayLabel(new Date(`${day.originalDate}T00:00:00.000Z`))
                : null
            const expanded = expandedDate === key
            return (
              <li
                key={key}
                className={`rounded-lg border border-neutral-100 ${
                  day.isPostponed ? 'bg-amber-50 text-amber-900' : 'bg-neutral-50 text-neutral-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedDate(expanded ? null : key)
                  }}
                  aria-expanded={expanded}
                  className="flex w-full flex-wrap items-center justify-between gap-1 px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-1 font-semibold">
                    {expanded ? (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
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
                </button>
                {expanded ? (
                  <ul className="space-y-1 border-t border-neutral-100 px-3 py-2">
                    {day.houses.length === 0 ? (
                      <li className="text-[11px] text-neutral-500">Tidak ada rumah.</li>
                    ) : (
                      day.houses.map((house) => (
                        <li key={house.id} className="text-[11px] text-neutral-700">
                          {house.ownerName} - {house.rt} ({house.gang})
                        </li>
                      ))
                    )}
                  </ul>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
