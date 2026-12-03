import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { APP_PATHS } from '@/config/routes'
import { ApiError } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
import { TextField } from '@/shared/components/ui/TextField'
import { VoidReasonDialog } from '@/shared/components/ui/VoidReasonDialog'
import { useToast } from '@/shared/components/ui/toast-constants'
import { formatWibDateLabel, formatWibTime, getTodayWib, toWibDateString } from '@/shared/lib/date'
import { ExpenseTab } from './finance/ExpenseTab'
import { PurchasesByItem } from './finance/PurchasesByItem'
import {
  createCashHandover,
  fetchCashHandovers,
  fetchCashReport,
  fetchCollectorBalances,
  fetchExpenseCategories,
  fetchFinanceCollectors,
  saveExpenseCategory,
  setExpenseCategoryActive,
  voidCashHandover,
  type CashHandover,
  type CashReport,
  type CollectorBalance,
  type ExpenseCategory,
  type FinanceCollector,
} from './financeApi'

const TAB_LABELS = ['Pengeluaran', 'Kategori', 'Setoran Tunai', 'Laporan Kas'] as const
type FinanceTab = (typeof TAB_LABELS)[number]

const rupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`
const today = (): string => toWibDateString(getTodayWib())

export function AdminFinancePage(): React.ReactElement {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [tab, setTab] = useState<FinanceTab>('Pengeluaran')
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [collectors, setCollectors] = useState<FinanceCollector[]>([])
  const [handovers, setHandovers] = useState<CashHandover[]>([])
  const [balances, setBalances] = useState<CollectorBalance[]>([])
  const [report, setReport] = useState<CashReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [categoryName, setCategoryName] = useState('')
  const [categoryKind, setCategoryKind] = useState<ExpenseCategory['kind']>('operasional')
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [collectorId, setCollectorId] = useState('')
  const [handoverAmount, setHandoverAmount] = useState('')
  const [handoverDate, setHandoverDate] = useState(today)
  const [handoverNote, setHandoverNote] = useState('')
  const [reportStart, setReportStart] = useState(today)
  const [reportEnd, setReportEnd] = useState(today)
  const [handoverVoidTarget, setHandoverVoidTarget] = useState<CashHandover | null>(null)
  const [handoverVoidError, setHandoverVoidError] = useState<string | null>(null)

  useEffect(() => {
    const cancelled = { value: false }
    void (async () => {
      const [categoriesRes, collectorsRes, handoversRes, balancesRes, reportRes] =
        await Promise.allSettled([
          fetchExpenseCategories(),
          fetchFinanceCollectors(),
          fetchCashHandovers(),
          fetchCollectorBalances(),
          fetchCashReport(today(), today()),
        ])
      if (cancelled.value) return
      // Setiap sumber independen; satu gagal tidak menghapus sumber lain.
      if (categoriesRes.status === 'fulfilled') setCategories(categoriesRes.value)
      if (collectorsRes.status === 'fulfilled') {
        setCollectors(collectorsRes.value)
        setCollectorId(collectorsRes.value[0]?.id ?? '')
      }
      if (handoversRes.status === 'fulfilled') setHandovers(handoversRes.value)
      if (balancesRes.status === 'fulfilled') setBalances(balancesRes.value)
      if (reportRes.status === 'fulfilled') setReport(reportRes.value)
      // Detail error (bukan silent) untuk log & banner.
      const failures = [
        ['expense-categories', categoriesRes],
        ['admin/collectors', collectorsRes],
        ['cash-handovers', handoversRes],
        ['reports/collector-balances', balancesRes],
        ['reports/cash', reportRes],
      ] as const
      for (const [name, res] of failures) {
        if (res.status === 'rejected') {
          const caught: unknown = res.reason
          console.error(`[admin/finance] gagal memuat ${name}:`, caught)
        }
      }
      const firstFailure = failures.find(([, res]) => res.status === 'rejected')?.[1]
      if (firstFailure?.status === 'rejected') {
        const caught: unknown = firstFailure.reason
        setError(
          caught instanceof ApiError ? caught.message : 'Gagal memuat sebagian data keuangan.',
        )
      }
      setLoading(false)
    })()
    return () => {
      cancelled.value = true
    }
  }, [])

  async function reloadFinance(): Promise<void> {
    const [categoriesRes, handoversRes, balancesRes] = await Promise.allSettled([
      fetchExpenseCategories(),
      fetchCashHandovers(),
      fetchCollectorBalances(),
    ])
    if (categoriesRes.status === 'fulfilled') {
      setCategories(categoriesRes.value)
    }
    if (handoversRes.status === 'fulfilled') setHandovers(handoversRes.value)
    if (balancesRes.status === 'fulfilled') setBalances(balancesRes.value)
    for (const res of [categoriesRes, handoversRes, balancesRes]) {
      if (res.status === 'rejected') {
        console.error('[admin/finance] reloadFinance gagal:', res.reason)
      }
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

  function cancelHandover(handover: CashHandover): void {
    setHandoverVoidError(null)
    setHandoverVoidTarget(handover)
  }

  async function confirmHandoverVoid(reason: string): Promise<void> {
    if (!handoverVoidTarget) return
    setBusy(true)
    setHandoverVoidError(null)
    try {
      await voidCashHandover(handoverVoidTarget.id, reason)
      await reloadFinance()
      showToast('Setoran dibatalkan dan saldo dihitung ulang.', 'success')
      setHandoverVoidTarget(null)
    } catch (caught: unknown) {
      const message =
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : 'Gagal membatalkan setoran.'
      setHandoverVoidError(message)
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
          <ExpenseTab categories={categories} showToast={showToast} />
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
                <option value="operasional">Operasional (rincian item opsional)</option>
                <option value="lainnya">Lainnya (rincian item opsional)</option>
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
                  type="date"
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
                  {balance.cashSources.length > 0 ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-brand">
                        Rincian asal dana ({String(balance.cashSources.length)})
                      </summary>
                      <ul className="mt-2 space-y-1.5">
                        {balance.cashSources.map((source) => (
                          <li
                            key={source.paymentId}
                            className="rounded-lg bg-surface px-3 py-2 text-[11px] text-neutral-700"
                          >
                            <p className="font-semibold text-neutral-900">
                              {source.house.ownerName} · RT {source.house.rt} · {source.house.gang}
                            </p>
                            <p>
                              {rupiah(source.amount)} · {source.method} ·{' '}
                              {source.verificationStatus} · {String(source.bagsCount ?? 0)} karung ·
                              tagihan {rupiah(source.feeAmount)}
                            </p>
                            <p className="text-neutral-500">
                              Jatuh tempo {formatWibDateLabel(new Date(source.dueDate))} · Diambil{' '}
                              {source.pickedAt !== null
                                ? `${formatWibDateLabel(new Date(source.pickedAt))}, ${formatWibTime(new Date(source.pickedAt))}`
                                : '—'}{' '}
                              · Dibayar {formatWibDateLabel(new Date(source.paidAt))},{' '}
                              {formatWibTime(new Date(source.paidAt))}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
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
                      Tanggal setoran {formatWibDateLabel(new Date(handover.handedOverAt))},{' '}
                      {formatWibTime(new Date(handover.handedOverAt))} ·{' '}
                      {handover.note ?? 'Tanpa catatan'}
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      Dicatat {formatWibDateLabel(new Date(handover.createdAt))},{' '}
                      {formatWibTime(new Date(handover.createdAt))}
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
                        cancelHandover(handover)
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
                  type="date"
                  value={reportStart}
                  onChange={setReportStart}
                  showLabel
                />
                <TextField
                  name="report-end"
                  label="Tanggal akhir"
                  type="date"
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
                  <p className="mt-1 text-xs text-neutral-500">Menurut penerima uang.</p>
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
                <PurchasesByItem
                  rows={report.purchasesByItem}
                  itemizedAmount={report.itemizedAmount}
                  totalExpenses={report.totalExpenses}
                />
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
      {handoverVoidTarget ? (
        <VoidReasonDialog
          title="Batalkan setoran?"
          subtitle={`${handoverVoidTarget.collector.fullName} · ${rupiah(handoverVoidTarget.amount)}`}
          busy={busy}
          error={handoverVoidError}
          onConfirm={confirmHandoverVoid}
          onCancel={() => {
            setHandoverVoidTarget(null)
          }}
        />
      ) : null}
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
