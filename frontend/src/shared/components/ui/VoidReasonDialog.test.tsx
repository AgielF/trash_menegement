import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { VoidReasonDialog } from './VoidReasonDialog'

describe('VoidReasonDialog', () => {
  it('requires a non-blank reason and submits the trimmed value', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <VoidReasonDialog
        title="Batalkan pengeluaran?"
        subtitle="Pembelian karung"
        busy={false}
        error={null}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Konfirmasi void' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Alasan wajib diisi.')
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Alasan pembatalan'), {
      target: { value: '  Salah input  ' },
    })
    await user.click(screen.getByRole('button', { name: 'Konfirmasi void' }))
    expect(onConfirm).toHaveBeenCalledWith('Salah input')
  })

  it('closes on Escape unless the dialog is busy', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    const { rerender } = render(
      <VoidReasonDialog
        title="Batalkan setoran?"
        subtitle="Petugas"
        busy={false}
        error={null}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )

    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledOnce()

    onCancel.mockClear()
    rerender(
      <VoidReasonDialog
        title="Batalkan setoran?"
        subtitle="Petugas"
        busy
        error={null}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )
    await user.keyboard('{Escape}')
    expect(onCancel).not.toHaveBeenCalled()
  })
})
