import { useEffect, useState } from 'react'
import { Button } from '@/shared/components/ui/Button'
import { formatWibDateLabel, formatWibTime } from '@/shared/lib/date'
import { fetchSubmissionPhotoBlob, type PickupSubmission } from '../api'

export function ValidationCard({
  item,
  busy,
  onAccept,
  onReject,
}: {
  item: PickupSubmission
  busy: boolean
  onAccept: (id: string) => void
  onReject: (item: PickupSubmission) => void
}): React.ReactElement {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const hasPhoto = item.photoKey !== null
  const house = item.record?.house
  const uploadTime = item.photoUploadedAt ?? item.createdAt

  useEffect(() => {
    if (!hasPhoto) return undefined
    const cancelled = { value: false }
    let url: string | null = null
    void fetchSubmissionPhotoBlob(item.id)
      .then((u) => {
        url = u
        if (!cancelled.value) setPhotoUrl(u)
      })
      .catch(() => undefined)
    return () => {
      cancelled.value = true
      if (url !== null) URL.revokeObjectURL(url)
    }
  }, [item.id, hasPhoto])

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex gap-3">
        {hasPhoto ? (
          photoUrl !== null ? (
            <img
              src={photoUrl}
              alt="Foto pengambilan"
              className="h-20 w-20 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <div className="h-20 w-20 shrink-0 rounded-lg bg-neutral-100" aria-busy="true" />
          )
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-[10px] text-neutral-500">
            Tanpa foto
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-neutral-900">{house?.ownerName ?? '—'}</p>
          <p className="text-xs text-neutral-600">
            {house?.rt ?? '—'} · {house?.gang ?? '—'}
          </p>
          <p className="mt-0.5 text-xs text-neutral-700">
            {item.record?.collectorId ?? item.submittedBy} · {String(item.declaredBags)} karung
          </p>
          <p className="text-[10px] text-neutral-500">
            {formatWibDateLabel(new Date(uploadTime))}, {formatWibTime(new Date(uploadTime))}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          label="Terima"
          variant="pill-green"
          disabled={busy}
          onClick={() => {
            onAccept(item.id)
          }}
        />
        <Button
          label="Tolak"
          variant="destructive"
          disabled={busy}
          onClick={() => {
            onReject(item)
          }}
        />
      </div>
    </article>
  )
}
