import { TextField } from '@/shared/components/ui/TextField'
import type { ExpenseCategory, ExpenseSuggestion } from '../financeApi'
import {
  calculateExpenseItemsTotal,
  normalizeExpenseItemText,
  type ExpenseItemDraft,
} from './expenseMath'

interface ExpenseItemsEditorProps {
  categoryKind: ExpenseCategory['kind']
  items: ExpenseItemDraft[]
  onItemsChange: (items: ExpenseItemDraft[]) => void
  detailsOpen: boolean
  onDetailsOpenChange: (open: boolean) => void
  manualAmount: string
  onManualAmountChange: (amount: string) => void
  suggestions: ExpenseSuggestion[]
  units: string[]
  disabled?: boolean
}

const EMPTY_ITEM: ExpenseItemDraft = {
  itemName: '',
  quantity: '1',
  unit: '',
  unitPrice: '',
}

export function ExpenseItemsEditor({
  categoryKind,
  items,
  onItemsChange,
  detailsOpen,
  onDetailsOpenChange,
  manualAmount,
  onManualAmountChange,
  suggestions,
  units,
  disabled = false,
}: ExpenseItemsEditorProps): React.ReactElement {
  const required = categoryKind === 'barang'
  const visible = required || detailsOpen
  const total = calculateExpenseItemsTotal(items)

  function updateItem(index: number, patch: Partial<ExpenseItemDraft>): void {
    onItemsChange(
      items.map((item, rowIndex) => {
        if (rowIndex !== index) return item
        const next = { ...item, ...patch }
        if (patch.itemName !== undefined) {
          const normalizedName = normalizeExpenseItemText(patch.itemName).toLocaleLowerCase('id-ID')
          const match = suggestions.find(
            (suggestion) =>
              normalizeExpenseItemText(suggestion.itemName).toLocaleLowerCase('id-ID') ===
              normalizedName,
          )
          if (match) {
            if (!next.unit.trim()) next.unit = match.unit
            if (!next.unitPrice.trim()) next.unitPrice = String(match.lastUnitPrice)
          }
        }
        return next
      }),
    )
  }

  function openDetails(): void {
    if (items.length === 0) onItemsChange([{ ...EMPTY_ITEM }])
    onDetailsOpenChange(true)
  }

  function closeDetails(): void {
    onItemsChange([])
    onDetailsOpenChange(false)
  }

  return (
    <div className="space-y-3">
      {!required && !visible ? (
        <button
          type="button"
          disabled={disabled}
          onClick={openDetails}
          className="rounded-full bg-surface px-4 py-2 text-xs font-bold text-brand disabled:opacity-60"
        >
          + Tambah rincian barang (opsional)
        </button>
      ) : null}

      {visible ? (
        <section className="space-y-3 rounded-xl bg-surface p-3" aria-label="Rincian barang">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Rincian Barang</h3>
              {required ? (
                <p className="text-xs text-neutral-500">Wajib untuk kategori barang.</p>
              ) : null}
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={disabled || items.length >= 50}
                onClick={() => {
                  onItemsChange([...items, { ...EMPTY_ITEM }])
                }}
                className="text-xs font-bold text-brand disabled:opacity-50"
              >
                + Tambah item
              </button>
              {!required ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={closeDetails}
                  className="text-xs font-semibold text-red-600 disabled:opacity-50"
                >
                  Hapus rincian
                </button>
              ) : null}
            </div>
          </div>

          {items.map((item, index) => {
            const itemListId = `expense-item-suggestions-${String(index)}`
            const unitListId = `expense-unit-suggestions-${String(index)}`
            return (
              <div
                key={`expense-item-${String(index)}`}
                className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2"
              >
                <TextField
                  name={`expense-item-name-${String(index)}`}
                  label="Nama item"
                  value={item.itemName}
                  onChange={(value) => {
                    updateItem(index, { itemName: value })
                  }}
                  list={itemListId}
                  required
                  disabled={disabled}
                  showLabel
                />
                <datalist id={itemListId}>
                  {suggestions.map((suggestion) => (
                    <option
                      key={`${suggestion.itemName}-${suggestion.unit}`}
                      value={suggestion.itemName}
                    />
                  ))}
                </datalist>
                <TextField
                  name={`expense-item-unit-${String(index)}`}
                  label="Satuan"
                  value={item.unit}
                  onChange={(value) => {
                    updateItem(index, { unit: value })
                  }}
                  list={unitListId}
                  required
                  disabled={disabled}
                  showLabel
                />
                <datalist id={unitListId}>
                  {units.map((unit) => (
                    <option key={unit} value={unit} />
                  ))}
                </datalist>
                <TextField
                  name={`expense-item-quantity-${String(index)}`}
                  label="Jumlah"
                  value={item.quantity}
                  onChange={(value) => {
                    updateItem(index, { quantity: value })
                  }}
                  inputMode="numeric"
                  required
                  disabled={disabled}
                  showLabel
                />
                <TextField
                  name={`expense-item-unit-price-${String(index)}`}
                  label="Harga satuan (Rp)"
                  value={item.unitPrice}
                  onChange={(value) => {
                    updateItem(index, { unitPrice: value })
                  }}
                  inputMode="numeric"
                  required
                  disabled={disabled}
                  showLabel
                />
                {items.length > 1 ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onItemsChange(items.filter((_, rowIndex) => rowIndex !== index))
                    }}
                    className="justify-self-start text-xs font-semibold text-red-600 disabled:opacity-50"
                  >
                    Hapus item
                  </button>
                ) : null}
              </div>
            )
          })}
          <p className="text-right text-sm font-bold">
            Total rincian: Rp {total.toLocaleString('id-ID')}
          </p>
          <TextField
            name="expense-amount-total"
            label="Jumlah pengeluaran (otomatis)"
            value={String(total)}
            onChange={() => undefined}
            inputMode="numeric"
            disabled
            showLabel
          />
        </section>
      ) : (
        <TextField
          name="expense-amount-manual"
          label="Jumlah (rupiah)"
          value={manualAmount}
          onChange={onManualAmountChange}
          inputMode="numeric"
          required
          disabled={disabled}
          showLabel
        />
      )}
    </div>
  )
}
