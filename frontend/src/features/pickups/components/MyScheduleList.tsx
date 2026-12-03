import { useEffect, useState } from 'react'
import { fetchMySchedule, type MyScheduleDay } from '../service'
import { formatWibDateLabel } from '@/shared/lib/date'

/** "Jadwal Saya" — 7 hari ke depan; diambil sekali saat mount (tidak memicu loop 429). */
export function MyScheduleList(): React.ReactElement {
  const [days, setDays] = useState<readonly MyScheduleDay[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const cancelled = { value: false }
    void fetchMySchedule()
      .then((rows) => {
        if (!cancelled.value) setDays(rows)
      })
      .catch(() => {
        if (!cancelled.value) setDays([])
      })
      .finally(() => {
        if (!cancelled.value) setLoading(false)
      })
    return () => {
      cancelled.value = true
    }
  }, [])

  return (
    <section
      className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"
      aria-label="Jadwal Saya"
    >
      <h2 className="text-sm font-bold text-neutral-900">Jadwal Saya</h2>
      <p className="mt-0.5 text-[11px] text-neutral-500">7 hari ke depan</p>
      {loading ? (
        <p className="mt-2 text-xs text-neutral-500" aria-busy="true">
          Memuat…
        </p>
      ) : days.length === 0 ? (
        <p className="mt-2 text-xs text-neutral-500">Belum ada jadwal.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {days.map((day) => (
            <li
              key={day.date}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                day.isPostponed
                  ? 'bg-neutral-100 text-neutral-500 line-through'
                  : 'bg-neutral-50 text-neutral-800'
              }`}
            >
              <span className="font-semibold">
                📅 {formatWibDateLabel(new Date(`${day.date}T00:00:00.000Z`))} ·{' '}
                {String(day.totalHouses)} Rumah
              </span>
              <span>
                {day.isPostponed
                  ? `Ditunda${day.reason !== null ? ` · ${day.reason}` : ''}`
                  : 'Normal'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
