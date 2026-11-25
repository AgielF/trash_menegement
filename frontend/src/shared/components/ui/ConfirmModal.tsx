import { useEffect, useRef, type ReactElement } from 'react'

interface ConfirmModalProps {
  isOpen: boolean
  title: string
  message: string
  confirmLabel?: string
  variant?: 'primary' | 'danger'
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Modal konfirmasi rekaan (menggantikan window.confirm/alert):
 * latar klik-tutup transparan, kotak putih bulat, tombol Batal dan Ya/Hapus.
 */
export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Ya',
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps): ReactElement | null {
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (isOpen) {
      confirmRef.current?.focus()
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Tutup modal"
        onClick={() => {
          onCancel()
        }}
        className="absolute inset-0 h-full w-full cursor-default border-none bg-transparent pointer-events-none"
      />
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="text-base font-bold text-neutral-900">{title}</h3>
        <p className="mt-2 text-sm text-neutral-600">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onCancel()
            }}
            className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            Batal
          </button>
          <button
            type="button"
            ref={confirmRef}
            onClick={() => {
              onConfirm()
            }}
            className={`rounded-xl px-4 py-2 text-sm font-medium text-white transition focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 ${
              variant === 'danger' ? 'bg-red-500 hover:bg-red-600' : 'bg-brand hover:bg-brand/90'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
