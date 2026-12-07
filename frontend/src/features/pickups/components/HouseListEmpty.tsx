export function HouseListEmpty({
  hasTodayPickup,
  nextScheduleLabel,
}: {
  hasTodayPickup: boolean
  nextScheduleLabel: string | null
}): React.ReactElement {
  return (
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
  )
}
