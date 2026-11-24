import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { APP_PATHS } from '@/config/routes'
import { ApiError } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
import { TextField } from '@/shared/components/ui/TextField'
import { useToast } from '@/shared/components/ui/toast-constants'
import { getTodayWib, toWibDateString } from '@/shared/lib/date'
import {
  createCashHandover,
  createExpense,
  fetchCashHandovers,
  fetchCashReport,
  fetchCollectorBalances,
  fetchExpenseCategories,
  fetchExpenses,
  fetchFinanceCollectors,
  saveExpenseCategory,
  setExpenseCategoryActive,
  voidCashHandover,
  voidExpense,
  type CashHandover,
  type CashReport,
  type CollectorBalance,
  type Expense,
  type ExpenseCategory,
  type FinanceCollector,
} from './financeApi'

const TAB_LABELS = ['Pengeluaran', 'Kategori', 'Setoran Tunai', 'Laporan Kas'] as const
type FinanceTab = (typeof TAB_LABELS)[number]
interface ExpenseItemDraft {
  itemName: string
  quantity: string
  unit: string
  unitPrice: string
}
const EMPTY_ITEM: ExpenseItemDraft = { itemName: '', quantity: '1', unit: 'pcs', unitPrice: '' }

const rupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`
const today = (): string => toWibDateString(getTodayWib())

export function AdminFinancePage(): React.ReactElement {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [tab, setTab] = useState<FinanceTab>('Pengeluaran')
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [collectors, setCollectors] = useState<FinanceCollector[]>([])
  const [handovers, setHandovers] = useState<CashHandover[]>([])
  const [balances, setBalances] = useState<CollectorBalance[]>([])
  const [report, setReport] = useState<CashReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categoryKind, setCategoryKind] = useState<ExpenseCategory['kind']>('operasional')
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [expenseDate, setExpenseDate] = useState(today)
  const [expenseAmount, setExpenseAmount] = useState('')
  const [description, setDescription] = useState('')
  const [vendorName, setVendorName] = useState('')
  const [items, setItems] = useState<ExpenseItemDraft[]>([{ ...EMPTY_ITEM }])
  const [collectorId, setCollectorId] = useState('')
  const [handoverAmount, setHandoverAmount] = useState('')
  const [handoverDate, setHandoverDate] = useState(today)
  const [handoverNote, setHandoverNote] = useState('')
  const [reportStart, setReportStart] = useState(today)
  const [reportEnd, setReportEnd] = useState(today)

  const selectedCategory = categories.find((category) => category.id === categoryId)
  const goodsTotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        const quantity = Number(item.quantity)
        const unitPrice = Number(item.unitPrice)
        return Number.isSafeInteger(quantity) && Number.isSafeInteger(unitPrice)
          ? sum + quantity * unitPrice
          : sum
      }, 0),
    [items],
  )

  useEffect(() => {
    let mounted = true
    void Promise.all([
      fetchExpenseCategories(),
      fetchExpenses(),
      fetchFinanceCollectors(),
      fetchCashHandovers(),
      fetchCollectorBalances(),
      fetchCashReport(today(), today()),
    ])
      .then(
        ([
          nextCategories,
          nextExpenses,
          nextCollectors,
          nextHandovers,
          nextBalances,
          nextReport,
        ]) => {
          if (!mounted) return
          setCategories(nextCategories)
          setExpenses(nextExpenses)
          setCollectors(nextCollectors)
          setHandovers(nextHandovers)
          setBalances(nextBalances)
          setReport(nextReport)
          setCategoryId(nextCategories.find((category) => category.isActive)?.id ?? '')
          setCollectorId(nextCollectors[0]?.id ?? '')
        },
      )
      .catch((caught: unknown) => {
        if (mounted)
          setError(caught instanceof ApiError ? caught.message : 'Gagal memuat data keuangan.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  async function reloadFinance(): Promise<void> {
    const [nextCategories, nextExpenses, nextHandovers, nextBalances] = await Promise.all([
      fetchExpenseCategories(),
      fetchExpenses(),
      fetchCashHandovers(),
      fetchCollectorBalances(),
    ])
    setCategories(nextCategories)
    setExpenses(nextExpenses)
    setHandovers(nextHandovers)
    setBalances(nextBalances)
    if (
      !categoryId ||
      !nextCategories.some((category) => category.id === categoryId && category.isActive)
    ) {
      setCategoryId(nextCategories.find((category) => category.isActive)?.id ?? '')
    }
  }

  function showError(caught: unknown, fallback: string): void {
    const message = caught instanceof ApiError ? caught.message : fallback
    setError(message)
    showToast(message, 'error')
  }

  async function submitCategory(): Promise<void> {
    setError(null)
    setBusy(true)
    try {
      const saved = await saveExpenseCategory({
        ...(editingCategoryId !== null ? { id: editingCategoryId } : {}),
        name: categoryName.trim(),
        kind: categoryKind,
      })
      await reloadFinance()
      setCategoryName('')
      setEditingCategoryId(null)
      setCategoryKind('operasional')
      showToast(`Kategori ${saved.name} tersimpan.`, 'success')
    } catch (caught: unknown) {
      showError(caught, 'Gagal menyimpan kategori.')
    } finally {
      setBusy(false)
    }
  }

  async function toggleCategory(category: ExpenseCategory): Promise<void> {
    setBusy(true)
    try {
      await setExpenseCategoryActive(category.id, !category.isActive)
      await reloadFinance()
      showToast(category.isActive ? 'Kategori dinonaktifkan.' : 'Kategori diaktifkan.', 'success')
    } catch (caught: unknown) {
      showError(caught, 'Gagal mengubah status kategori.')
    } finally {
      setBusy(false)
    }
  }

  async function submitExpense(): Promise<void> {
    setError(null)
    const amount = selectedCategory?.kind === 'barang' ? goodsTotal : Number(expenseAmount)
    if (!categoryId || !Number.isSafeInteger(amount) || amount <= 0) {
      setError('Pilih kategori dan masukkan jumlah pengeluaran yang valid.')
      return
    }
    const expenseItems =
      selectedCategory?.kind === 'barang'
        ? items.map((item) => ({
            itemName: item.itemName.trim(),
            quantity: Number(item.quantity),
            unit: item.unit.trim(),
            unitPrice: Number(item.unitPrice),
          }))
        : undefined
    if (
      expenseItems?.some(
        (item) => !item.itemName || !item.unit || item.quantity < 1 || item.unitPrice < 0,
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
      await reloadFinance()
      setExpenseAmount('')
      setDescription('')
      setVendorName('')
      setItems([{ ...EMPTY_ITEM }])
      showToast('Pengeluaran tercatat.', 'success')
    } catch (caught: unknown) {
      showError(caught, 'Gagal mencatat pengeluaran.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelExpense(expense: Expense): Promise<void> {
    const reason = window.prompt(`Alasan membatalkan pengeluaran ${expense.description}:`)
    if (reason === null) return
    setBusy(true)
    try {
      await voidExpense(expense.id, reason)
      await reloadFinance()
      showToast('Pengeluaran dibatalkan dan tetap tersimpan di riwayat.', 'success')
    } catch (caught: unknown) {
      showError(caught, 'Gagal membatalkan pengeluaran.')
    } finally {
      setBusy(false)
    }
  }

  async function submitHandover(): Promise<void> {
    const amount = Number(handoverAmount)
    if (!collectorId || !Number.isSafeInteger(amount) || amount <= 0) {
      setError('Pilih petugas dan masukkan jumlah setoran yang valid.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await createCashHandover({
        collectorId,
        amount,
        handedOverAt: handoverDate,
        ...(handoverNote.trim() ? { note: handoverNote.trim() } : {}),
      })
      await reloadFinance()
      setHandoverAmount('')
      setHandoverNote('')
      showToast('Setoran tunai berhasil dicatat.', 'success')
    } catch (caught: unknown) {
      showError(caught, 'Gagal mencatat setoran tunai.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelHandover(handover: CashHandover): Promise<void> {
    const reason = window.prompt(`Alasan membatalkan setoran ${rupiah(handover.amount)}:`)
    if (reason === null) return
    setBusy(true)
    try {
      await voidCashHandover(handover.id, reason)
      await reloadFinance()
      showToast('Setoran dibatalkan dan saldo dihitung ulang.', 'success')
    } catch (caught: unknown) {
      showError(caught, 'Gagal membatalkan setoran.')
    } finally {
      setBusy(false)
    }
  }

  async function loadReport(): Promise<void> {
    setError(null)
    setBusy(true)
    try {
      setReport(await fetchCashReport(reportStart, reportEnd))
    } catch (caught: unknown) {
      showError(caught, 'Gagal memuat laporan kas.')
    } finally {
      setBusy(false)
    }
  }

  function editCategory(category: ExpenseCategory): void {
    setEditingCategoryId(category.id)
    setCategoryName(category.name)
    setCategoryKind(category.kind)
    setTab('Kategori')
  }

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-surface pb-6">
      <CurvedHeader>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => void navigate(APP_PATHS.admin)}
            className="rounded-full bg-white/15 px-3 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-white"
          >
            ← Kembali
          </button>
          <h1 className="text-lg font-bold">Keuangan &amp; Pengeluaran</h1>
        </div>
        <p className="mt-1 text-xs font-medium">Catatan append-only · tanggal bisnis WIB</p>
      </CurvedHeader>

      <section className="relative -mt-7 px-4 pt-5">
        <div
          className="flex gap-2 overflow-x-auto rounded-2xl bg-white p-2 shadow-sm"
          role="tablist"
          aria-label="Menu keuangan"
        >
          {TAB_LABELS.map((label) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={tab === label}
              onClick={() => {
                setTab(label)
              }}
              className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold focus-visible:ring-2 focus-visible:ring-action ${tab === label ? 'bg-brand text-white' : 'bg-surface text-neutral-700'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {error !== null ? (
          <p role="alert" className="mt-3 rounded-xl bg-white p-3 text-sm text-status-kasbon">
            {error}
          </p>
        ) : null}
        {loading ? (
          <p className="py-10 text-center text-sm text-neutral-500" aria-busy="true">
            Memuat data keuangan…
          </p>
        ) : null}

        {!loading && tab === 'Pengeluaran' ? (
          <div className="mt-4 space-y-4">
            <form
              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
              onSubmit={(event) => {
                event.preventDefault()
                void submitExpense()
              }}
            >
              <h2 className="text-base font-bold">Catat Pengeluaran</h2>
              <label
                className="block text-xs font-medium text-neutral-700"
                htmlFor="expense-category"
              >
                Kategori
              </label>
              <select
                id="expense-category"
                value={categoryId}
                onChange={(event) => {
                  setCategoryId(event.target.value)
                }}
                className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
              >
                <option value="">Pilih kategori aktif</option>
                {categories
                  .filter((category) => category.isActive)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </select>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  name="expense-date"
                  label="Tanggal (WIB)"
                  value={expenseDate}
                  onChange={setExpenseDate}
                  showLabel
                />
                <TextField
                  name="vendor-name"
                  label="Nama toko/vendor (opsional)"
                  value={vendorName}
                  onChange={setVendorName}
                  showLabel
                />
              </div>
              <TextField
                name="expense-description"
                label="Keterangan"
                value={description}
                onChange={setDescription}
                showLabel
              />
              {selectedCategory?.kind === 'barang' ? (
                <div className="space-y-3 rounded-xl bg-surface p-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Rincian Barang</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setItems((current) => [...current, { ...EMPTY_ITEM }])
                      }}
                      className="text-xs font-bold text-brand"
                    >
                      + Tambah item
                    </button>
                  </div>
                  {items.map((item, index) => (
                    <div
                      key={`item-${index.toString()}`}
                      className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2"
                    >
                      <TextField
                        name={`item-name-${index.toString()}`}
                        label="Nama item"
                        value={item.itemName}
                        onChange={(value) => {
                          setItems((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, itemName: value } : row,
                            ),
                          )
                        }}
                        showLabel
                      />
                      <TextField
                        name={`item-unit-${index.toString()}`}
                        label="Satuan"
                        value={item.unit}
                        onChange={(value) => {
                          setItems((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, unit: value } : row,
                            ),
                          )
                        }}
                        showLabel
                      />
                      <TextField
                        name={`item-quantity-${index.toString()}`}
                        label="Jumlah"
                        value={item.quantity}
                        onChange={(value) => {
                          setItems((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, quantity: value } : row,
                            ),
                          )
                        }}
                        inputMode="numeric"
                        showLabel
                      />
                      <TextField
                        name={`item-price-${index.toString()}`}
                        label="Harga satuan (Rp)"
                        value={item.unitPrice}
                        onChange={(value) => {
                          setItems((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, unitPrice: value } : row,
                            ),
                          )
                        }}
                        inputMode="numeric"
                        showLabel
                      />
                      {items.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setItems((current) =>
                              current.filter((_, rowIndex) => rowIndex !== index),
                            )
                          }}
                          className="justify-self-start text-xs font-semibold text-red-600"
                        >
                          Hapus item
                        </button>
                      ) : null}
                    </div>
                  ))}
                  <p className="text-right text-sm font-bold">Total barang: {rupiah(goodsTotal)}</p>
                </div>
              ) : (
                <TextField
                  name="expense-amount"
                  label="Jumlah (rupiah)"
                  value={expenseAmount}
                  onChange={setExpenseAmount}
                  inputMode="numeric"
                  showLabel
                />
              )}
              <Button type="submit" label="Simpan Pengeluaran" loading={busy} />
            </form>

            <div className="space-y-2">
              <h2 className="px-1 text-sm font-bold">Riwayat Pengeluaran</h2>
              {expenses.length === 0 ? (
                <p className="rounded-2xl bg-white p-4 text-sm text-neutral-500">
                  Belum ada pengeluaran.
                </p>
              ) : (
                expenses.map((expense) => (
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
                      <p className="mt-2 text-xs text-neutral-600">
                        {expense.items
                          .map((item) => `${item.itemName} (${String(item.quantity)} ${item.unit})`)
                          .join(' · ')}
                      </p>
                    ) : null}
                    {expense.voidedAt !== null ? (
                      <p className="mt-2 text-xs font-semibold text-red-600">
                        Dibatalkan: {expense.voidReason}
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          void cancelExpense(expense)
                        }}
                        className="mt-3 text-xs font-bold text-red-600 disabled:opacity-50"
                      >
                        Void dengan alasan
                      </button>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>
        ) : null}

        {!loading && tab === 'Kategori' ? (
          <div className="mt-4 space-y-4">
            <form
              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
              onSubmit={(event) => {
                event.preventDefault()
                void submitCategory()
              }}
            >
              <h2 className="text-base font-bold">
                {editingCategoryId ? 'Ubah Kategori' : 'Tambah Kategori'}
              </h2>
              <TextField
                name="category-name"
                label="Nama kategori"
                value={categoryName}
                onChange={setCategoryName}
                showLabel
              />
              <label className="block text-xs font-medium text-neutral-700" htmlFor="category-kind">
                Jenis kategori
              </label>
              <select
                id="category-kind"
                value={categoryKind}
                onChange={(event) => {
                  setCategoryKind(event.target.value as ExpenseCategory['kind'])
                }}
                className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
              >
                <option value="barang">Barang (wajib rincian item)</option>
                <option value="operasional">Operasional</option>
                <option value="lainnya">Lainnya</option>
              </select>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  label={editingCategoryId ? 'Simpan Perubahan' : 'Tambah Kategori'}
                  loading={busy}
                />
                {editingCategoryId ? (
                  <Button
                    label="Batal"
                    variant="pill-green"
                    onClick={() => {
                      setEditingCategoryId(null)
                      setCategoryName('')
                    }}
                  />
                ) : null}
              </div>
            </form>
            <div className="space-y-2">
              {categories.map((category) => (
                <article
                  key={category.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm"
                >
                  <div>
                    <p className="text-sm font-bold">{category.name}</p>
                    <p className="text-xs text-neutral-600">
                      {category.kind} · {category.isActive ? 'Aktif' : 'Nonaktif'}
                    </p>
                  </div>
                  <div className="flex gap-3 text-xs font-bold">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        editCategory(category)
                      }}
                      className="text-brand disabled:opacity-50"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void toggleCategory(category)
                      }}
                      className="text-red-600 disabled:opacity-50"
                    >
                      {category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}

        {!loading && tab === 'Setoran Tunai' ? (
          <div className="mt-4 space-y-4">
            <form
              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
              onSubmit={(event) => {
                event.preventDefault()
                void submitHandover()
              }}
            >
              <h2 className="text-base font-bold">Catat Setoran Petugas</h2>
              <label
                className="block text-xs font-medium text-neutral-700"
                htmlFor="handover-collector"
              >
                Petugas
              </label>
              <select
                id="handover-collector"
                value={collectorId}
                onChange={(event) => {
                  setCollectorId(event.target.value)
                }}
                className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
              >
                <option value="">Pilih petugas</option>
                {collectors.map((collector) => (
                  <option key={collector.id} value={collector.id}>
                    {collector.fullName}
                  </option>
                ))}
              </select>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  name="handover-amount"
                  label="Jumlah setoran (rupiah)"
                  value={handoverAmount}
                  onChange={setHandoverAmount}
                  inputMode="numeric"
                  showLabel
                />
                <TextField
                  name="handover-date"
                  label="Tanggal setoran (WIB)"
                  value={handoverDate}
                  onChange={setHandoverDate}
                  showLabel
                />
              </div>
              <TextField
                name="handover-note"
                label="Catatan (opsional)"
                value={handoverNote}
                onChange={setHandoverNote}
                showLabel
              />
              <p className="text-xs text-neutral-500">
                Jumlah setoran dicatat sesuai uang yang diterima; saldo negatif tidak diblokir.
              </p>
              <Button type="submit" label="Simpan Setoran" loading={busy} />
            </form>

            <section className="space-y-2">
              <h2 className="px-1 text-sm font-bold">Saldo Tunai Petugas</h2>
              {balances.map((balance) => (
                <article
                  key={balance.id}
                  className="flex justify-between rounded-2xl bg-white p-4 shadow-sm"
                >
                  <div>
                    <p className="text-sm font-bold">{balance.fullName}</p>
                    <p className="text-xs text-neutral-600">
                      Diterima {rupiah(balance.cashReceived)} · Disetor{' '}
                      {rupiah(balance.cashDeposited)}
                    </p>
                  </div>
                  <p className="text-sm font-bold">{rupiah(balance.balance)}</p>
                </article>
              ))}
            </section>
            <section className="space-y-2">
              <h2 className="px-1 text-sm font-bold">Riwayat Setoran</h2>
              {handovers.map((handover) => (
                <article
                  key={handover.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm"
                >
                  <div>
                    <p className="text-sm font-bold">
                      {handover.collector.fullName} · {rupiah(handover.amount)}
                    </p>
                    <p className="text-xs text-neutral-600">
                      {new Date(handover.handedOverAt).toLocaleString('id-ID', {
                        timeZone: 'Asia/Jakarta',
                      })}{' '}
                      WIB · {handover.note ?? 'Tanpa catatan'}
                    </p>
                    {handover.voidedAt !== null ? (
                      <p className="mt-1 text-xs font-semibold text-red-600">
                        Dibatalkan: {handover.voidReason}
                      </p>
                    ) : null}
                  </div>
                  {handover.voidedAt === null ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void cancelHandover(handover)
                      }}
                      className="text-xs font-bold text-red-600 disabled:opacity-50"
                    >
                      Void
                    </button>
                  ) : null}
                </article>
              ))}
            </section>
          </div>
        ) : null}

        {!loading && tab === 'Laporan Kas' ? (
          <div className="mt-4 space-y-4">
            <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="text-base font-bold">Laporan Kas · WIB</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  name="report-start"
                  label="Tanggal mulai"
                  value={reportStart}
                  onChange={setReportStart}
                  showLabel
                />
                <TextField
                  name="report-end"
                  label="Tanggal akhir"
                  value={reportEnd}
                  onChange={setReportEnd}
                  showLabel
                />
              </div>
              <Button
                label="Tampilkan Laporan"
                loading={busy}
                onClick={() => {
                  void loadReport()
                }}
              />
            </section>
            {report !== null ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Summary label="Pemasukan" amount={report.totalIncome} />
                  <Summary label="Pengeluaran" amount={report.totalExpenses} />
                  <Summary label="Saldo Periode" amount={report.balance} />
                </div>
                <section className="rounded-2xl bg-white p-4 shadow-sm">
                  <h3 className="text-sm font-bold">Pemasukan per Petugas</h3>
                  {report.incomeByCollector.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-500">
                      Belum ada pemasukan pada periode ini.
                    </p>
                  ) : (
                    report.incomeByCollector.map((row) => (
                      <div key={row.collectorId} className="mt-2 flex justify-between text-sm">
                        <span>{row.collectorName}</span>
                        <strong>{rupiah(row.amount)}</strong>
                      </div>
                    ))
                  )}
                  <h3 className="mt-5 text-sm font-bold">Pengeluaran per Kategori</h3>
                  {report.expensesByCategory.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-500">
                      Belum ada pengeluaran pada periode ini.
                    </p>
                  ) : (
                    report.expensesByCategory.map((row) => (
                      <div key={row.categoryId} className="mt-2 flex justify-between text-sm">
                        <span>
                          {row.categoryName} ({row.count})
                        </span>
                        <strong>{rupiah(row.amount)}</strong>
                      </div>
                    ))
                  )}
                </section>
                <section className="space-y-2">
                  <h3 className="px-1 text-sm font-bold">Rincian Pengeluaran</h3>
                  {report.expenses.map((expense) => (
                    <article
                      key={expense.id}
                      className="flex justify-between rounded-2xl bg-white p-4 text-sm shadow-sm"
                    >
                      <span>
                        {expense.description}
                        <small className="mt-1 block text-xs text-neutral-500">
                          {expense.expenseDate.slice(0, 10)} · {expense.category.name}
                          {expense.voidedAt ? ' · VOID' : ''}
                        </small>
                      </span>
                      <strong>{rupiah(expense.amount)}</strong>
                    </article>
                  ))}
                </section>
              </>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  )
}

function Summary({ label, amount }: { label: string; amount: number }): React.ReactElement {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-xs text-neutral-600">{label}</p>
      <p className="mt-1 text-lg font-bold">{rupiah(amount)}</p>
    </article>
  )
}
