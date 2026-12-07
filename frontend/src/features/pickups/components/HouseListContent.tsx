import type { PickupRow } from '@/shared/db/db'
import { formatWibDateLabel, formatWibTime } from '@/shared/lib/date'
import { HouseCard } from '../HouseCard'
import type { ProcessedImage } from '../imageProcessor'

export function HouseListContent({
  rows,
  today,
  pendingRecordIds,
  watermarkTime,
  watermarkUserName,
  sacksCount,
  onSacksChange,
  onSavePickup,
  onSkip,
}: {
  rows: readonly PickupRow[]
  today: string
  pendingRecordIds: ReadonlySet<string>
  watermarkTime: Date
  watermarkUserName: string
  sacksCount: Record<string, number>
  onSacksChange: (houseId: string, count: number) => void
  onSavePickup: (houseId: string, jumlahKarung: number, photo: ProcessedImage) => void
  onSkip: (houseId: string) => void
}): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {rows.map((row) => {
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
            watermarkText={`${formatWibDateLabel(watermarkTime)} ${formatWibTime(watermarkTime)}\n${watermarkUserName}\nRT ${row.house.rt} · ${row.house.ownerName}`}
            sacksCount={sacksCount[row.id] ?? 0}
            onSacksChange={onSacksChange}
            onSavePickup={(houseId, jumlahKarung, photo) => {
              onSavePickup(houseId, jumlahKarung, photo)
            }}
            onSkip={onSkip}
          />
        )
      })}
    </div>
  )
}
