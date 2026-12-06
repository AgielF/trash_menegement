import { useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { deriveDisplayStatus, STATUS_PRESENTATION, type CardStatusInput } from '@/config/status'
import { formatWibDateLabel, formatWibTime } from '@/shared/lib/date'
import { PICKUP_FEE_PER_SACK } from './service'
import { processImage, type ProcessedImage } from './imageProcessor'

interface CardData extends CardStatusInput {
  id: string
  ownerName: string
  rt: string
  gang: string
  pendingSync?: boolean
  routeOrder?: number | null
  skipInfo?: { reason: string; createdAt?: string }
  validationStatus?: string | null
  rejectReason?: string | null
  declaredBags?: number
  /** Jadwal (dueDate) kurang dari hari ini & belum diambil → tunggakan. */
  isOverdue?: boolean
}

export interface HouseCardProps {
  house: CardData
  /** Jumlah karung yang dipilih untuk rumah ini (default 0). */
  sacksCount: number
  /** Ubah jumlah karung; parent menjamin nilai integer ≥ 0. */
  onSacksChange: (houseId: string, count: number) => void
  /** F7 — simpan pengambilan langsung dari kartu. */
  onSavePickup: (houseId: string, jumlahKarung: number, photo: ProcessedImage) => void
  watermarkText: string
  /** F8 — buka dialog skip. */
  onSkip: (houseId: string) => void
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`
}

/**
 * Kartu rumah persis referensi Daftar Rumah: sudut membulat, warna latar
 * berdasarkan status, nama pemilik + "RT .. · Gang ..", label status teks di kanan.
 * F7 inline stepper: jika "Belum diambil", kartu berisi stepper karung +
 * total tagihan + "Simpan Pengambilan" + "Skip" tanpa membuka modal.
 */
export function HouseCard({
  house,
  sacksCount,
  onSacksChange,
  onSavePickup,
  onSkip,
  watermarkText,
}: HouseCardProps): React.ReactElement {
  const status = deriveDisplayStatus(house)
  const presentation = STATUS_PRESENTATION[status]
  const isPendingValidation =
    house.validationStatus === 'menunggu_foto' || house.validationStatus === 'menunggu_validasi'
  const isRejected = house.validationStatus === 'ditolak'
  const [resubmitting, setResubmitting] = useState(false)
  const showPickupForm =
    (status === 'belum_diambil' && !isPendingValidation && !isRejected) ||
    (isRejected && resubmitting)
  const showSkipAction = status === 'belum_diambil' && !isPendingValidation && !isRejected
  const totalAmount = sacksCount * PICKUP_FEE_PER_SACK
  const fileInput = useRef<HTMLInputElement>(null)
  const [processedPhoto, setProcessedPhoto] = useState<{
    image: ProcessedImage
    previewUrl: string
  } | null>(null)
  const [processingPhoto, setProcessingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)

  useEffect(
    () => () => {
      if (processedPhoto !== null) URL.revokeObjectURL(processedPhoto.previewUrl)
    },
    [processedPhoto],
  )

  async function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file === undefined) return
    setProcessedPhoto(null)
    setPhotoError(null)
    setProcessingPhoto(true)
    try {
      const image = await processImage(file, watermarkText)
      const previewUrl = URL.createObjectURL(new Blob([image.buffer], { type: image.mime }))
      setProcessedPhoto({ image, previewUrl })
    } catch (error: unknown) {
      setPhotoError(error instanceof Error ? error.message : 'Foto gagal diproses.')
    } finally {
      setProcessingPhoto(false)
    }
  }

  return (
    <article
      className={`rounded-2xl px-4 py-3 shadow-sm ${isPendingValidation ? 'bg-amber-50' : isRejected ? 'bg-red-50' : presentation.className}`}
    >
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
            <h3 className="truncate text-sm font-bold text-neutral-900">
              {house.ownerName || '(Tanpa Nama)'}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-neutral-900">
            RT {house.rt} · Gang {house.gang}
          </p>
        </div>
        <div className="shrink-0 text-right">
          {house.isOverdue === true && status === 'belum_diambil' ? (
            <span className="mb-1 inline-flex rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-800">
              Tunggakan
            </span>
          ) : null}
          {isPendingValidation ? (
            <p role="status" className="text-xs font-bold text-amber-800">
              ⏳ Menunggu Validasi Admin
            </p>
          ) : isRejected ? (
            <p role="status" className="max-w-48 text-xs font-bold text-red-800">
              ❌ Ditolak: {house.rejectReason?.trim() ?? 'Alasan tidak tersedia'}
            </p>
          ) : status === 'skip' ? (
            <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
              Di-skip
            </span>
          ) : (
            <p className="text-xs font-semibold text-neutral-900">{presentation.label}</p>
          )}
          {house.pendingSync === true ? (
            <p className="mt-1 text-[10px] font-semibold text-amber-800" role="status">
              ⏳ Menunggu Sinkronisasi
            </p>
          ) : null}
        </div>
      </div>

      {status === 'skip' ? (
        <div className="mt-3 space-y-1 text-xs text-neutral-700">
          {house.skipInfo?.createdAt !== undefined &&
          !Number.isNaN(new Date(house.skipInfo.createdAt).getTime()) ? (
            <p>
              {formatWibDateLabel(new Date(house.skipInfo.createdAt))} -{' '}
              {formatWibTime(new Date(house.skipInfo.createdAt))}
            </p>
          ) : null}
          {house.skipInfo?.reason.trim() ? (
            <p className="text-[11px]">Alasan: {house.skipInfo.reason}</p>
          ) : null}
        </div>
      ) : null}

      {isRejected && !resubmitting ? (
        <button
          type="button"
          onClick={() => {
            onSacksChange(house.id, house.declaredBags ?? sacksCount)
            setProcessedPhoto(null)
            setResubmitting(true)
          }}
          className="mt-3 min-h-11 rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 focus-visible:ring-2 focus-visible:ring-action"
        >
          Hitung Ulang &amp; Foto Ulang
        </button>
      ) : null}

      {isRejected && resubmitting ? (
        <button
          type="button"
          onClick={() => {
            setResubmitting(false)
          }}
          className="mt-3 rounded-md px-3 py-2 text-sm font-semibold text-neutral-700 underline focus-visible:ring-2 focus-visible:ring-action"
        >
          Batalkan foto ulang
        </button>
      ) : null}

      {showPickupForm ? (
        <div className="mt-3 pt-3">
          <p className="text-xs font-semibold text-neutral-700">
            Tarif: {formatRupiah(PICKUP_FEE_PER_SACK)} / karung
          </p>

          <div className="mt-3 space-y-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Pilih foto karung"
              className="sr-only"
              onChange={(event) => void handlePhotoChange(event)}
            />
            <button
              type="button"
              disabled={processingPhoto}
              onClick={() => fileInput.current?.click()}
              className="min-h-11 rounded-md border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-brand/5 focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50"
            >
              {processingPhoto ? 'Memproses foto…' : 'Ambil Foto'}
            </button>
            {processedPhoto !== null ? (
              <img
                src={processedPhoto.previewUrl}
                alt="Pratinjau foto karung yang sudah diproses"
                className="max-h-48 rounded-lg object-contain"
              />
            ) : null}
            {photoError !== null ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {photoError}
              </p>
            ) : null}
          </div>

          <div className="mt-4 flex flex-col gap-4 border-t border-gray-300 pt-4 md:flex-row md:items-end md:justify-between">
            <p aria-live="polite" className="text-sm font-semibold text-gray-800">
              Estimasi: {formatRupiah(totalAmount)}
            </p>

            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center overflow-hidden rounded-md border border-gray-300 bg-white">
                <button
                  type="button"
                  aria-label="Kurangi karung"
                  disabled={sacksCount <= 0}
                  onClick={() => {
                    onSacksChange(house.id, sacksCount - 1)
                  }}
                  className="flex h-8 w-8 items-center justify-center bg-neutral-100 hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-action disabled:opacity-40"
                >
                  <Minus aria-hidden="true" className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  aria-label="Jumlah karung"
                  value={sacksCount}
                  onChange={(event) => {
                    // Hanya angka positif (minimal 0): buang karakter non-digit.
                    const digits = event.target.value.replace(/\D/g, '')
                    onSacksChange(house.id, digits === '' ? 0 : Number(digits))
                  }}
                  className="h-8 w-8 min-w-0 bg-transparent text-center font-bold text-neutral-900 focus-visible:ring-2 focus-visible:ring-action"
                />
                <button
                  type="button"
                  aria-label="Tambah karung"
                  onClick={() => {
                    onSacksChange(house.id, sacksCount + 1)
                  }}
                  className="flex h-8 w-8 items-center justify-center bg-neutral-100 hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-action"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={sacksCount <= 0 || processedPhoto === null || processingPhoto}
                  onClick={() => {
                    if (processedPhoto !== null) {
                      onSavePickup(house.id, sacksCount, processedPhoto.image)
                    }
                  }}
                  className="rounded-md bg-green-500 px-4 py-2 text-sm font-semibold text-white hover:bg-green-600 focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50"
                >
                  Simpan Pengambilan
                </button>
                {showSkipAction ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSkip(house.id)
                    }}
                    className="rounded-md bg-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-300 focus-visible:ring-2 focus-visible:ring-action"
                  >
                    Skip
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  )
}
