import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Expense, ExpenseCategory } from '../financeApi'
import { deleteExpense, updateExpense } from '../financeApi'
import type { useExpenseHistory } from './useExpenseHistory'
import { ExpenseHistory } from './ExpenseHistory'

vi.mock('../financeApi', () => ({
  deleteExpense: vi.fn(),
  updateExpense: vi.fn(),
}))

const category: ExpenseCategory = {
  id: 'category-1',
  name: 'Operasional',
  kind: 'operasional',
  isActive: true,
}

const expense: Expense = {
  id: 'expense-1',
  expenseDate: '2026-11-20T00:00:00.000Z',
  amount: 3000,
  description: 'Beli bahan',
  vendorName: 'Toko Ciwidey',
  voidedAt: null,
  voidReason: null,
  category,
  items: [
    {
      id: 'item-1',
      itemName: 'Kantong',
      quantity: 2,
      unit: 'pak',
      unitPrice: 1500,
      lineTotal: 3000,
    },
  ],
}

const history = {
  draftFilters: { q: '', categoryId: '', status: 'semua' as const, startDate: '', endDate: '' },
  setDraftFilters: vi.fn(),
  expenses: [expense],
  page: 1,
  hasMore: false,
  total: 1,
  loading: false,
  error: null,
  applyFilters: vi.fn(),
  resetFilters: vi.fn(),
  loadMore: vi.fn(),
  reload: vi.fn(),
} as unknown as ReturnType<typeof useExpenseHistory>

const updateMock = vi.mocked(updateExpense)
const deleteMock = vi.mocked(deleteExpense)

function renderHistory(): { onChanged: ReturnType<typeof vi.fn> } {
  const onChanged = vi.fn().mockResolvedValue(undefined)
  render(
    <ExpenseHistory
      categories={[category]}
      showToast={vi.fn()}
      history={history}
      suggestions={[]}
      units={['pak']}
      onChanged={onChanged}
    />,
  )
  return { onChanged }
}

describe('ExpenseHistory edit and soft-delete actions', () => {
  beforeEach(() => {
    updateMock.mockReset()
    deleteMock.mockReset()
  })

  it('prefills the edit dialog and submits the itemized replacement payload', async () => {
    const user = userEvent.setup()
    const { onChanged } = renderHistory()
    updateMock.mockResolvedValue(expense)

    await user.click(screen.getByRole('button', { name: 'Edit Beli bahan' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit pengeluaran' })
    expect(within(dialog).getByLabelText('Nama item')).toHaveValue('Kantong')
    expect(within(dialog).getByLabelText('Jumlah')).toHaveValue('2')
    expect(within(dialog).getByLabelText('Satuan')).toHaveValue('pak')
    expect(within(dialog).getByLabelText('Harga satuan (Rp)')).toHaveValue('1500')

    await user.click(within(dialog).getByRole('button', { name: 'Simpan perubahan' }))

    expect(updateMock).toHaveBeenCalledWith('expense-1', {
      categoryId: 'category-1',
      expenseDate: '2026-11-20',
      amount: 3000,
      description: 'Beli bahan',
      vendorName: 'Toko Ciwidey',
      items: [{ itemName: 'Kantong', quantity: 2, unit: 'pak', unitPrice: 1500 }],
    })
    expect(onChanged).toHaveBeenCalledOnce()
  })

  it('asks for confirmation before requesting the soft delete', async () => {
    const user = userEvent.setup()
    const { onChanged } = renderHistory()
    deleteMock.mockResolvedValue({ ...expense, voidedAt: '2026-12-05T00:00:00.000Z' })

    await user.click(screen.getByRole('button', { name: 'Hapus Beli bahan' }))
    const dialog = screen.getByRole('dialog', { name: 'Hapus pengeluaran?' })
    expect(deleteMock).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }))

    expect(deleteMock).toHaveBeenCalledWith('expense-1')
    expect(onChanged).toHaveBeenCalledOnce()
  })
})
