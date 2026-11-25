import { deriveDisplayStatus, STATUS_PRESENTATION, type CardStatusInput } from '@/config/status'

interface CardData extends CardStatusInput {
  id: string
  ownerName: string
  rt: string
  gang: string
  pendingSync?: boolean
  routeOrder?: number | null
}

/**
 * Kartu rumah persis referensi Daftar Rumah: sudut membulat, warna latar
 * berdasarkan status, nama pemilik + "RT .. · Gang ..", label status teks di kanan.
 */
export function HouseCard({ house }: { house: CardData }): React.ReactElement {
  const status = deriveDisplayStatus(house)
  const presentation = STATUS_PRESENTATION[status]
  return (
    <article className={`rounded-2xl px-4 py-3 shadow-sm ${presentation.className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {house.routeOrder !== null && house.routeOrder !== undefined ? (
              <span
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand/10 text-[10px] font-bold text-brand"
                title={`Urutan rute #${house.routeOrder.toString()}`}
              >
                {house.routeOrder.toString()}
              </span>
            ) : null}
            <h3 className="truncate text-sm font-bold text-neutral-900">{house.ownerName}</h3>
          </div>
          <p className="mt-0.5 text-xs text-neutral-900">
            RT {house.rt} · Gang {house.gang}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-semibold text-neutral-900">{presentation.label}</p>
          {house.pendingSync === true ? (
            <p className="mt-1 text-[10px] font-semibold text-amber-800" role="status">
              ⏳ Menunggu Sinkronisasi
            </p>
          ) : null}
        </div>
      </div>
    </article>
  )
}
