import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TextAreaField } from './TextAreaField'

interface VoidReasonDialogProps {
  title: string
  subtitle: string
  busy: boolean
  error: string | null
  onConfirm: (reason: string) => void | Promise<void>
  onCancel: () => void
}

export function VoidReasonDialog({
  title,
  subtitle,
  busy,
  error,
  onConfirm,
  onCancel,
}: VoidReasonDialogProps): React.ReactElement {
  const [reason, setReason] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const reasonField = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    reasonField.current?.focus()
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape' && !busy) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [busy, onCancel])

  function confirm(): void {
    const cleanReason = reason.trim()
    if (!cleanReason) {
      setValidationError('Alasan wajib diisi.')
      return
    }
    if (cleanReason.length > 500) {
      setValidationError('Alasan maksimal 500 karakter.')
      return
    }
    setValidationError(null)
    void onConfirm(cleanReason)
  }

  return (
    <Dialog
      title={title}
      subtitle={subtitle}
      error={validationError ?? error}
      onClose={() => {
        if (!busy) onCancel()
      }}
    >
      <TextAreaField
        name="void-reason"
        label="Alasan pembatalan"
        value={reason}
        onChange={(value) => {
          setReason(value)
          setValidationError(null)
        }}
        maxLength={500}
        required
        disabled={busy}
        inputRef={reasonField}
      />
      <p className="mt-1 text-right text-xs text-neutral-500" aria-live="polite">
        {reason.length}/500
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <Button label="Batal" variant="pill-green" disabled={busy} onClick={onCancel} />
        <Button
          label="Konfirmasi void"
          variant="destructive"
          disabled={busy}
          loading={busy}
          onClick={confirm}
        />
      </div>
    </Dialog>
  )
}
