import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ExpenseItemDraft } from './expenseMath'
import { ExpenseItemsEditor } from './ExpenseItemsEditor'

const item: ExpenseItemDraft = {
  itemName: 'Karung',
  quantity: '2',
  unit: 'pak',
  unitPrice: '1500',
}

const baseProps = {
  categoryKind: 'barang' as const,
  items: [item],
  onItemsChange: vi.fn(),
  detailsOpen: true,
  onDetailsOpenChange: vi.fn(),
  manualAmount: '',
  onManualAmountChange: vi.fn(),
  suggestions: [{ itemName: 'Karung', unit: 'pak', lastUnitPrice: 1500, uses: 3 }],
  units: ['pcs', 'pak'],
}

describe('ExpenseItemsEditor', () => {
  it('requires item details for barang and locks amount to the calculated total', () => {
    render(<ExpenseItemsEditor {...baseProps} />)

    expect(screen.getByLabelText('Nama item')).toBeRequired()
    expect(screen.getByLabelText('Jumlah pengeluaran (otomatis)')).toBeDisabled()
    expect(screen.getByLabelText('Jumlah pengeluaran (otomatis)')).toHaveValue('3000')
    expect(screen.queryByRole('button', { name: /Tambah rincian barang/ })).not.toBeInTheDocument()
  })

  it('fills suggested unit and price when a known item name is selected', () => {
    const onItemsChange = vi.fn()
    render(
      <ExpenseItemsEditor
        {...baseProps}
        items={[{ ...item, itemName: '', unit: '', unitPrice: '' }]}
        onItemsChange={onItemsChange}
      />,
    )

    fireEvent.change(screen.getByLabelText('Nama item'), { target: { value: 'Karung' } })

    expect(onItemsChange).toHaveBeenCalledWith([{ ...item, itemName: 'Karung' }])
  })

  it('keeps item details optional on operational categories', () => {
    render(
      <ExpenseItemsEditor
        {...baseProps}
        categoryKind="operasional"
        detailsOpen={false}
        items={[]}
      />,
    )

    expect(
      screen.getByRole('button', { name: '+ Tambah rincian barang (opsional)' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Jumlah (rupiah)')).toBeEnabled()
    expect(screen.queryByLabelText('Jumlah pengeluaran (otomatis)')).not.toBeInTheDocument()
  })
})
