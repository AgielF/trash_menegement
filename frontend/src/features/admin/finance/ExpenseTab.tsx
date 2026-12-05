import { useMemo, useState } from 'react'
import { ApiError } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { TextField } from '@/shared/components/ui/TextField'
import { getTodayWib, toWibDateString } from '@/shared/lib/date'
import { createExpense, type ExpenseCategory } from '../financeApi'
import { ExpenseHistory } from './ExpenseHistory'
import { ExpenseItemsEditor } from './ExpenseItemsEditor'
import {
  calculateExpenseItemsTotal,
  normalizeExpenseItems,
  type ExpenseItemDraft,
} from './expenseMath'
import { useExpenseHistory } from './useExpenseHistory'
import { useExpenseSuggestions } from './useExpenseSuggestions'

interface ExpenseTabProps {
  categories: ExpenseCategory[]
  showToast: (message: string, type: 'success' | 'error') => void
}

const EMPTY_ITEM: ExpenseItemDraft = {
  itemName: '',
  quantity: '1',
  unit: '',
  unitPrice: '',
}
const today = (): string => toWibDateString(getTodayWib())
const rupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`

export function ExpenseTab({ categories, showToast }: ExpenseTabProps): React.ReactElement {
  const initialCategory = categories.find((category) => category.isActive)
  const [categoryId, setCategoryId] = useState(initialCategory?.id ?? '')
  const [expenseDate, setExpenseDate] = useState(today)
  const [manualAmount, setManualAmount] = useState('')
  const [description, setDescription] = useState('')
  const [vendorName, setVendorName] = useState('')
  const [items, setItems] = useState<ExpenseItemDraft[]>(() =>
    initialCategory?.kind === 'barang' ? [{ ...EMPTY_ITEM }] : [],
  )
  const [detailsOpen, setDetailsOpen] = useState(initialCategory?.kind === 'barang')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const history = useExpenseHistory()
  const suggestions = useExpenseSuggestions()

  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories],
  )
  const selectedCategory = categories.find((category) => category.id === categoryId)
  const hasItemDetails = selectedCategory?.kind === 'barang' || detailsOpen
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

  function showError(caught: unknown): void {
    const message =
      caught instanceof ApiError || caught instanceof Error
        ? caught.message
        : 'Gagal mencatat pengeluaran.'
    setError(message)
    showToast(message, 'error')
  }

  async function submitExpense(): Promise<void> {
    setError(null)
    const amount = hasItemDetails ? itemTotal : Number(manualAmount)
    if (
      !selectedCategory ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > 2_147_483_647
    ) {
      setError('Pilih kategori dan masukkan jumlah pengeluaran yang valid.')
      return
    }
    if (!description.trim()) {
      setError('Keterangan pengeluaran wajib diisi.')
      return
    }
    if (selectedCategory.kind === 'barang' && items.length === 0) {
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
          !Number.isSafeInteger(item.quantity * item.unitPrice),
      )
    ) {
      setError('Lengkapi nama, jumlah, satuan, dan harga setiap item barang.')
      return
    }

    setBusy(true)
    try {
      await createExpense({
        categoryId,
        expenseDate,
        amount,
        description: description.trim(),
        ...(vendorName.trim() ? { vendorName: vendorName.trim() } : {}),
        ...(expenseItems ? { items: expenseItems } : {}),
      })
      await Promise.all([history.reload(), suggestions.reload()])
      setManualAmount('')
      setDescription('')
      setVendorName('')
      if (selectedCategory.kind === 'barang') {
        setItems([{ ...EMPTY_ITEM }])
        setDetailsOpen(true)
      } else {
        setItems([])
        setDetailsOpen(false)
      }
      showToast('Pengeluaran tercatat.', 'success')
    } catch (caught: unknown) {
      showError(caught)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <form
        className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault()
          void submitExpense()
        }}
      >
        <h2 className="text-base font-bold">Catat Pengeluaran</h2>
        <div>
          <label
            className="mb-1 block text-xs font-medium text-neutral-700"
            htmlFor="expense-category"
          >
            Kategori
          </label>
          <select
            id="expense-category"
            value={categoryId}
            onChange={(event) => {
              selectCategory(event.target.value)
            }}
            className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
            required
          >
            <option value="">Pilih kategori aktif</option>
            {activeCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            name="expense-date"
            label="Tanggal (WIB)"
            type="date"
            value={expenseDate}
            onChange={setExpenseDate}
            required
            disabled={busy}
            showLabel
          />
          <TextField
            name="vendor-name"
            label="Nama toko/vendor (opsional)"
            value={vendorName}
            onChange={setVendorName}
            disabled={busy}
            showLabel
          />
        </div>
        <TextField
          name="expense-description"
          label="Keterangan"
          value={description}
          onChange={setDescription}
          required
          disabled={busy}
          showLabel
        />
        {selectedCategory ? (
          <ExpenseItemsEditor
            categoryKind={selectedCategory.kind}
            items={items}
            onItemsChange={setItems}
            detailsOpen={detailsOpen}
            onDetailsOpenChange={setDetailsOpen}
            manualAmount={manualAmount}
            onManualAmountChange={setManualAmount}
            suggestions={suggestions.items}
            units={suggestions.units}
            disabled={busy}
          />
        ) : (
          <TextField
            name="expense-amount-manual"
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
        <Button type="submit" label="Simpan Pengeluaran" loading={busy} />
        {hasItemDetails ? (
          <p className="text-right text-xs text-neutral-500">
            Jumlah terkunci dari rincian: {rupiah(itemTotal)}
          </p>
        ) : null}
      </form>

      <ExpenseHistory
        categories={categories}
        history={history}
        showToast={showToast}
        suggestions={suggestions.items}
        units={suggestions.units}
        onChanged={async () => {
          await Promise.all([history.reload(), suggestions.reload()])
        }}
      />
    </div>
  )
}
