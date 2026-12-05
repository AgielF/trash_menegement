import { useMemo, useState } from 'react'
import { ApiError } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { Dialog } from '@/shared/components/ui/Dialog'
import { TextField } from '@/shared/components/ui/TextField'
import type { Expense, ExpenseCategory, ExpensePayload, ExpenseSuggestion } from '../financeApi'
import { ExpenseItemsEditor } from './ExpenseItemsEditor'
import {
  calculateExpenseItemsTotal,
  normalizeExpenseItems,
  type ExpenseItemDraft,
} from './expenseMath'

interface EditExpenseDialogProps {
  expense: Expense
  categories: ExpenseCategory[]
  suggestions: ExpenseSuggestion[]
  units: string[]
  onSave: (payload: ExpensePayload) => Promise<void>
  onCancel: () => void
}

const EMPTY_ITEM: ExpenseItemDraft = {
  itemName: '',
  quantity: '1',
  unit: '',
  unitPrice: '',
}

export function EditExpenseDialog({
  expense,
  categories,
  suggestions,
  units,
  onSave,
  onCancel,
}: EditExpenseDialogProps): React.ReactElement {
  const [categoryId, setCategoryId] = useState(expense.category.id)
  const [expenseDate, setExpenseDate] = useState(expense.expenseDate.slice(0, 10))
  const [manualAmount, setManualAmount] = useState(String(expense.amount))
  const [description, setDescription] = useState(expense.description)
  const [vendorName, setVendorName] = useState(expense.vendorName ?? '')
  const [items, setItems] = useState<ExpenseItemDraft[]>(() =>
    expense.items.map((item) => ({
      itemName: item.itemName,
      quantity: String(item.quantity),
      unit: item.unit,
      unitPrice: String(item.unitPrice),
    })),
  )
  const [detailsOpen, setDetailsOpen] = useState(expense.items.length > 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedCategory = categories.find((category) => category.id === categoryId)
  const originalCategory = expense.category.id === categoryId ? expense.category : undefined
  const categoryKind = selectedCategory?.kind ?? originalCategory?.kind
  const activeCategory = categories.find(
    (category) => category.id === categoryId && category.isActive,
  )
  const hasItemDetails = categoryKind === 'barang' || detailsOpen
  const itemTotal = useMemo(() => calculateExpenseItemsTotal(items), [items])

  function selectCategory(nextId: string): void {
    setCategoryId(nextId)
    const nextCategory = categories.find((category) => category.id === nextId)
    if (nextCategory?.kind === 'barang') {
      setItems((current) => (current.length > 0 ? current : [{ ...EMPTY_ITEM }]))
      setDetailsOpen(true)
    } else {
      setItems([])
      setDetailsOpen(false)
    }
  }

  async function submit(event: React.SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)

    const amount = hasItemDetails ? itemTotal : Number(manualAmount)
    if (!activeCategory || !Number.isSafeInteger(amount) || amount <= 0 || amount > 2_147_483_647) {
      setError('Pilih kategori aktif dan masukkan jumlah pengeluaran yang valid.')
      return
    }
    if (!description.trim()) {
      setError('Keterangan pengeluaran wajib diisi.')
      return
    }
    if (activeCategory.kind === 'barang' && items.length === 0) {
      setError('Kategori barang wajib memiliki rincian item.')
      return
    }

    const expenseItems = hasItemDetails ? normalizeExpenseItems(items) : undefined
    if (
      expenseItems?.some(
        (item) =>
          !item.itemName ||
          !item.unit ||
          !Number.isSafeInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 1_000_000 ||
          !Number.isSafeInteger(item.unitPrice) ||
          item.unitPrice < 0 ||
          item.unitPrice > 2_147_483_647 ||
          !Number.isSafeInteger(item.quantity * item.unitPrice) ||
          item.quantity * item.unitPrice > 2_147_483_647,
      )
    ) {
      setError('Lengkapi nama, jumlah, satuan, dan harga setiap item barang.')
      return
    }

    setBusy(true)
    try {
      await onSave({
        categoryId,
        expenseDate,
        amount,
        description: description.trim(),
        ...(vendorName.trim() ? { vendorName: vendorName.trim() } : {}),
        ...(expenseItems ? { items: expenseItems } : {}),
      })
    } catch (caught: unknown) {
      const message =
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : 'Gagal memperbarui pengeluaran.'
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Edit pengeluaran"
      subtitle={`${expense.description} · Rp ${expense.amount.toLocaleString('id-ID')}`}
      onClose={() => {
        if (!busy) onCancel()
      }}
      className="max-h-[90dvh] max-w-2xl overflow-y-auto"
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <div>
          <label
            className="mb-1 block text-xs font-medium text-neutral-700"
            htmlFor="expense-edit-category"
          >
            Kategori
          </label>
          <select
            id="expense-edit-category"
            value={categoryId}
            onChange={(event) => {
              selectCategory(event.target.value)
            }}
            className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
            required
            disabled={busy}
          >
            <option value="">Pilih kategori aktif</option>
            {categories
              .filter((category) => category.isActive || category.id === categoryId)
              .map((category) => (
                <option key={category.id} value={category.id} disabled={!category.isActive}>
                  {category.name}
                  {!category.isActive ? ' (nonaktif — pilih kategori aktif)' : ''}
                </option>
              ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            name="expense-edit-date"
            label="Tanggal (WIB)"
            type="date"
            value={expenseDate}
            onChange={setExpenseDate}
            required
            disabled={busy}
            showLabel
          />
          <TextField
            name="expense-edit-vendor"
            label="Nama toko/vendor (opsional)"
            value={vendorName}
            onChange={setVendorName}
            disabled={busy}
            showLabel
          />
        </div>
        <TextField
          name="expense-edit-description"
          label="Keterangan"
          value={description}
          onChange={setDescription}
          required
          disabled={busy}
          showLabel
        />
        {categoryKind !== undefined ? (
          <ExpenseItemsEditor
            categoryKind={categoryKind}
            items={items}
            onItemsChange={setItems}
            detailsOpen={detailsOpen}
            onDetailsOpenChange={setDetailsOpen}
            manualAmount={manualAmount}
            onManualAmountChange={setManualAmount}
            suggestions={suggestions}
            units={units}
            disabled={busy}
          />
        ) : (
          <TextField
            name="expense-edit-amount"
            label="Jumlah (rupiah)"
            value={manualAmount}
            onChange={setManualAmount}
            inputMode="numeric"
            required
            disabled={busy}
            showLabel
          />
        )}
        {error ? (
          <p role="alert" className="text-sm text-status-kasbon">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button label="Batal" variant="pill-green" disabled={busy} onClick={onCancel} />
          <Button label="Simpan perubahan" type="submit" loading={busy} />
        </div>
        {hasItemDetails ? (
          <p className="text-right text-xs text-neutral-500">
            Jumlah terkunci dari rincian: Rp {itemTotal.toLocaleString('id-ID')}
          </p>
        ) : null}
      </form>
    </Dialog>
  )
}
