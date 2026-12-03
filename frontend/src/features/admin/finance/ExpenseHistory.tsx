import { useState } from 'react'
import { ApiError } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { TextField } from '@/shared/components/ui/TextField'
import { VoidReasonDialog } from '@/shared/components/ui/VoidReasonDialog'
import type { Expense, ExpenseCategory } from '../financeApi'
import { voidExpense } from '../financeApi'
import type { useExpenseHistory } from './useExpenseHistory'

interface ExpenseHistoryProps {
  categories: ExpenseCategory[]
  showToast: (message: string, type: 'success' | 'error') => void
  history: ReturnType<typeof useExpenseHistory>
}

const rupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`

export function ExpenseHistory({
  categories,
  showToast,
  history,
}: ExpenseHistoryProps): React.ReactElement {
  const [voidTarget, setVoidTarget] = useState<Expense | null>(null)
  const [voidBusy, setVoidBusy] = useState(false)
  const [voidError, setVoidError] = useState<string | null>(null)

  function updateFilter<K extends keyof typeof history.draftFilters>(
    key: K,
    value: (typeof history.draftFilters)[K],
  ): void {
    history.setDraftFilters((current) => ({ ...current, [key]: value }))
  }

  async function confirmVoid(reason: string): Promise<void> {
    if (!voidTarget) return
    setVoidBusy(true)
    setVoidError(null)
    try {
      await voidExpense(voidTarget.id, reason)
      await history.reload()
      showToast('Pengeluaran dibatalkan dan tetap tersimpan di riwayat.', 'success')
      setVoidTarget(null)
    } catch (caught: unknown) {
      const message =
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : 'Gagal membatalkan pengeluaran.'
      setVoidError(message)
    } finally {
      setVoidBusy(false)
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="expense-history-title">
      <h2 id="expense-history-title" className="px-1 text-sm font-bold">
        Riwayat Pengeluaran
      </h2>
      <form
        className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          history.applyFilters()
        }}
      >
        <TextField
          name="expense-filter-q"
          label="Cari keterangan, vendor, atau barang"
          type="search"
          value={history.draftFilters.q}
          onChange={(value) => {
            updateFilter('q', value)
          }}
          showLabel
        />
        <div>
          <label
            htmlFor="expense-filter-category"
            className="mb-1 block text-xs font-medium text-neutral-700"
          >
            Kategori
          </label>
          <select
            id="expense-filter-category"
            value={history.draftFilters.categoryId}
            onChange={(event) => {
              updateFilter('categoryId', event.target.value)
            }}
            className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
          >
            <option value="">Semua kategori</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="expense-filter-status"
            className="mb-1 block text-xs font-medium text-neutral-700"
          >
            Status
          </label>
          <select
            id="expense-filter-status"
            value={history.draftFilters.status}
            onChange={(event) => {
              updateFilter('status', event.target.value as typeof history.draftFilters.status)
            }}
            className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
          >
            <option value="semua">Semua status</option>
            <option value="aktif">Aktif</option>
            <option value="void">Void</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TextField
            name="expense-filter-start-date"
            label="Dari tanggal (WIB)"
            type="date"
            value={history.draftFilters.startDate}
            onChange={(value) => {
              updateFilter('startDate', value)
            }}
            showLabel
          />
          <TextField
            name="expense-filter-end-date"
            label="Sampai tanggal (WIB)"
            type="date"
            value={history.draftFilters.endDate}
            onChange={(value) => {
              updateFilter('endDate', value)
            }}
            showLabel
          />
        </div>
        <div className="flex items-end gap-2 sm:col-span-2">
          <Button type="submit" label="Terapkan" loading={history.loading} className="flex-1" />
          <Button
            label="Reset"
            variant="pill-green"
            disabled={history.loading}
            onClick={history.resetFilters}
          />
        </div>
      </form>

      {history.error ? (
        <p role="alert" className="rounded-xl bg-white p-4 text-sm text-status-kasbon">
          {history.error}
        </p>
      ) : null}
      {history.loading && history.expenses.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-neutral-500" aria-busy="true">
          Memuat riwayat pengeluaran…
        </p>
      ) : null}
      {!history.loading && history.expenses.length === 0 && !history.error ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-neutral-500">
          Belum ada pengeluaran yang cocok.
        </p>
      ) : null}
      {history.expenses.map((expense) => (
        <article key={expense.id} className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold">{expense.description}</p>
              <p className="mt-1 text-xs text-neutral-600">
                {expense.category.name} · {expense.expenseDate.slice(0, 10)} ·{' '}
                {expense.vendorName ?? 'Tanpa vendor'}
              </p>
            </div>
            <p className="text-sm font-bold">{rupiah(expense.amount)}</p>
          </div>
          {expense.items.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs text-neutral-600">
              {expense.items.map((item) => (
                <li key={item.id}>
                  {item.itemName} ({String(item.quantity)} {item.unit}) · {rupiah(item.lineTotal)}
                </li>
              ))}
            </ul>
          ) : null}
          {expense.voidedAt !== null ? (
            <p className="mt-2 text-xs font-semibold text-red-600">
              Dibatalkan: {expense.voidReason}
            </p>
          ) : (
            <button
              type="button"
              disabled={history.loading || voidBusy}
              onClick={() => {
                setVoidError(null)
                setVoidTarget(expense)
              }}
              className="mt-3 text-xs font-bold text-red-600 disabled:opacity-50"
            >
              Void dengan alasan
            </button>
          )}
        </article>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs text-neutral-500">
          Menampilkan {String(history.expenses.length)} dari {String(history.total)} pengeluaran ·
          halaman {String(history.page)}
        </p>
        {history.hasMore ? (
          <Button
            label="Muat lebih banyak"
            variant="pill-green"
            loading={history.loading}
            onClick={history.loadMore}
          />
        ) : null}
      </div>
      {voidTarget ? (
        <VoidReasonDialog
          title="Batalkan pengeluaran?"
          subtitle={`${voidTarget.description} · ${rupiah(voidTarget.amount)}`}
          busy={voidBusy}
          error={voidError}
          onConfirm={confirmVoid}
          onCancel={() => {
            setVoidTarget(null)
          }}
        />
      ) : null}
    </section>
  )
}
