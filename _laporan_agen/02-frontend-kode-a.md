# 02 — Frontend Kode (verbatim)

Read-only. `nl -ba`. Baseline `_laporan_agen/.baseline`.

## MANIFEST

| path | baris | fungsi singkat | commit terakhir |
|---|---|---|---|| frontend/src/features/admin/AdminFinancePage.tsx | 933 | admin-finance | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| frontend/src/features/admin/financeApi.ts | 193 | finance-api | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| frontend/src/config/routes.ts | 252 | routes | 945e807 feat(seed): verifikasi sukses UI multi-collector dan penambahan rumah tanpa petugas |
| frontend/src/shared/components/ui/Button.tsx | 44 | ui | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/shared/components/ui/CurvedHeader.tsx | 21 | ui | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/shared/components/ui/TextField.tsx | 65 | ui | 3cbfd06 feat: initial frontend PWA (auth, beranda, daftar rumah, sync offline, kasbon/uang, admin) |
| frontend/src/shared/components/ui/FormField.tsx | 77 | ui | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/shared/components/ui/SelectField.tsx | 60 | ui | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/shared/components/ui/toast-constants.ts | 73 | ui | ee6a6ba refactor(ui): ekspor showGlobalToast agar bisa dipakai di luar komponen |
| frontend/src/shared/components/ui/Dialog.tsx | 54 | ui | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/shared/api/http.ts | 84 | http | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| frontend/src/shared/api/requestCache.ts | 117 | request-cache | 77925a4 fix(frontend): resolve remaining eslint errors (react-refresh + no-unnecessary-condition) |
| frontend/src/shared/lib/date.ts | 122 | date | 3104fce feat(date): tambah formatWibTime untuk jam WIB |
| frontend/src/features/payment/format.ts | 13 | money | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/features/payment/clamp.ts | 20 | clamp | 3cbfd06 feat: initial frontend PWA (auth, beranda, daftar rumah, sync offline, kasbon/uang, admin) |
| frontend/src/features/auth/store.ts | 43 | auth | 58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives) |
| frontend/src/shared/db/db.ts | 116 | db | 2f2d39b fix(frontend): saring rumah tidak valid pada sync, kasbon, dan daftar hari ini |
| frontend/src/features/admin/api.ts | 329 | admin-api | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| frontend/package.json | 68 | frontend-package | 230528e chore(frontend): tambah dexie-react-hooks |

-----

## frontend/src/features/admin/AdminFinancePage.tsx
path=frontend/src/features/admin/AdminFinancePage.tsx | baris=933 | fungsi=admin-finance | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { useEffect, useMemo, useState } from 'react'
     2	import { useNavigate } from 'react-router-dom'
     3	import { APP_PATHS } from '@/config/routes'
     4	import { ApiError } from '@/shared/api/http'
     5	import { Button } from '@/shared/components/ui/Button'
     6	import { CurvedHeader } from '@/shared/components/ui/CurvedHeader'
     7	import { TextField } from '@/shared/components/ui/TextField'
     8	import { useToast } from '@/shared/components/ui/toast-constants'
     9	import { formatWibDateLabel, formatWibTime, getTodayWib, toWibDateString } from '@/shared/lib/date'
    10	import {
    11	  createCashHandover,
    12	  createExpense,
    13	  fetchCashHandovers,
    14	  fetchCashReport,
    15	  fetchCollectorBalances,
    16	  fetchExpenseCategories,
    17	  fetchExpenses,
    18	  fetchFinanceCollectors,
    19	  saveExpenseCategory,
    20	  setExpenseCategoryActive,
    21	  voidCashHandover,
    22	  voidExpense,
    23	  type CashHandover,
    24	  type CashReport,
    25	  type CollectorBalance,
    26	  type Expense,
    27	  type ExpenseCategory,
    28	  type FinanceCollector,
    29	} from './financeApi'
    30	
    31	const TAB_LABELS = ['Pengeluaran', 'Kategori', 'Setoran Tunai', 'Laporan Kas'] as const
    32	type FinanceTab = (typeof TAB_LABELS)[number]
    33	interface ExpenseItemDraft {
    34	  itemName: string
    35	  quantity: string
    36	  unit: string
    37	  unitPrice: string
    38	}
    39	const EMPTY_ITEM: ExpenseItemDraft = { itemName: '', quantity: '1', unit: 'pcs', unitPrice: '' }
    40	
    41	const rupiah = (amount: number): string => `Rp ${amount.toLocaleString('id-ID')}`
    42	const today = (): string => toWibDateString(getTodayWib())
    43	
    44	export function AdminFinancePage(): React.ReactElement {
    45	  const navigate = useNavigate()
    46	  const { showToast } = useToast()
    47	  const [tab, setTab] = useState<FinanceTab>('Pengeluaran')
    48	  const [categories, setCategories] = useState<ExpenseCategory[]>([])
    49	  const [expenses, setExpenses] = useState<Expense[]>([])
    50	  const [collectors, setCollectors] = useState<FinanceCollector[]>([])
    51	  const [handovers, setHandovers] = useState<CashHandover[]>([])
    52	  const [balances, setBalances] = useState<CollectorBalance[]>([])
    53	  const [report, setReport] = useState<CashReport | null>(null)
    54	  const [loading, setLoading] = useState(true)
    55	  const [busy, setBusy] = useState(false)
    56	  const [error, setError] = useState<string | null>(null)
    57	  const [categoryId, setCategoryId] = useState('')
    58	  const [categoryName, setCategoryName] = useState('')
    59	  const [categoryKind, setCategoryKind] = useState<ExpenseCategory['kind']>('operasional')
    60	  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
    61	  const [expenseDate, setExpenseDate] = useState(today)
    62	  const [expenseAmount, setExpenseAmount] = useState('')
    63	  const [description, setDescription] = useState('')
    64	  const [vendorName, setVendorName] = useState('')
    65	  const [items, setItems] = useState<ExpenseItemDraft[]>([{ ...EMPTY_ITEM }])
    66	  const [collectorId, setCollectorId] = useState('')
    67	  const [handoverAmount, setHandoverAmount] = useState('')
    68	  const [handoverDate, setHandoverDate] = useState(today)
    69	  const [handoverNote, setHandoverNote] = useState('')
    70	  const [reportStart, setReportStart] = useState(today)
    71	  const [reportEnd, setReportEnd] = useState(today)
    72	
    73	  const selectedCategory = categories.find((category) => category.id === categoryId)
    74	  const goodsTotal = useMemo(
    75	    () =>
    76	      items.reduce((sum, item) => {
    77	        const quantity = Number(item.quantity)
    78	        const unitPrice = Number(item.unitPrice)
    79	        return Number.isSafeInteger(quantity) && Number.isSafeInteger(unitPrice)
    80	          ? sum + quantity * unitPrice
    81	          : sum
    82	      }, 0),
    83	    [items],
    84	  )
    85	
    86	  useEffect(() => {
    87	    const cancelled = { value: false }
    88	    void (async () => {
    89	      const [categoriesRes, expensesRes, collectorsRes, handoversRes, balancesRes, reportRes] =
    90	        await Promise.allSettled([
    91	          fetchExpenseCategories(),
    92	          fetchExpenses(),
    93	          fetchFinanceCollectors(),
    94	          fetchCashHandovers(),
    95	          fetchCollectorBalances(),
    96	          fetchCashReport(today(), today()),
    97	        ])
    98	      if (cancelled.value) return
    99	      // Setiap sumber independen; satu gagal tidak menghapus sumber lain.
   100	      if (categoriesRes.status === 'fulfilled') {
   101	        setCategories(categoriesRes.value)
   102	        setCategoryId(categoriesRes.value.find((c) => c.isActive)?.id ?? '')
   103	      }
   104	      if (expensesRes.status === 'fulfilled') setExpenses(expensesRes.value)
   105	      if (collectorsRes.status === 'fulfilled') {
   106	        setCollectors(collectorsRes.value)
   107	        setCollectorId(collectorsRes.value[0]?.id ?? '')
   108	      }
   109	      if (handoversRes.status === 'fulfilled') setHandovers(handoversRes.value)
   110	      if (balancesRes.status === 'fulfilled') setBalances(balancesRes.value)
   111	      if (reportRes.status === 'fulfilled') setReport(reportRes.value)
   112	      // Detail error (bukan silent) untuk log & banner.
   113	      const failures = [
   114	        ['expense-categories', categoriesRes],
   115	        ['expenses', expensesRes],
   116	        ['admin/collectors', collectorsRes],
   117	        ['cash-handovers', handoversRes],
   118	        ['reports/collector-balances', balancesRes],
   119	        ['reports/cash', reportRes],
   120	      ] as const
   121	      for (const [name, res] of failures) {
   122	        if (res.status === 'rejected') {
   123	          const caught: unknown = res.reason
   124	          console.error(`[admin/finance] gagal memuat ${name}:`, caught)
   125	        }
   126	      }
   127	      const firstFailure = failures.find(([, res]) => res.status === 'rejected')?.[1]
   128	      if (firstFailure?.status === 'rejected') {
   129	        const caught: unknown = firstFailure.reason
   130	        setError(
   131	          caught instanceof ApiError ? caught.message : 'Gagal memuat sebagian data keuangan.',
   132	        )
   133	      }
   134	      setLoading(false)
   135	    })()
   136	    return () => {
   137	      cancelled.value = true
   138	    }
   139	  }, [])
   140	
   141	  async function reloadFinance(): Promise<void> {
   142	    const [categoriesRes, expensesRes, handoversRes, balancesRes] = await Promise.allSettled([
   143	      fetchExpenseCategories(),
   144	      fetchExpenses(),
   145	      fetchCashHandovers(),
   146	      fetchCollectorBalances(),
   147	    ])
   148	    if (categoriesRes.status === 'fulfilled') {
   149	      const nextCategories = categoriesRes.value
   150	      setCategories(nextCategories)
   151	      if (
   152	        !categoryId ||
   153	        !nextCategories.some((category) => category.id === categoryId && category.isActive)
   154	      ) {
   155	        setCategoryId(nextCategories.find((category) => category.isActive)?.id ?? '')
   156	      }
   157	    }
   158	    if (expensesRes.status === 'fulfilled') setExpenses(expensesRes.value)
   159	    if (handoversRes.status === 'fulfilled') setHandovers(handoversRes.value)
   160	    if (balancesRes.status === 'fulfilled') setBalances(balancesRes.value)
   161	    for (const res of [categoriesRes, expensesRes, handoversRes, balancesRes]) {
   162	      if (res.status === 'rejected') {
   163	        console.error('[admin/finance] reloadFinance gagal:', res.reason)
   164	      }
   165	    }
   166	  }
   167	
   168	  function showError(caught: unknown, fallback: string): void {
   169	    const message = caught instanceof ApiError ? caught.message : fallback
   170	    setError(message)
   171	    showToast(message, 'error')
   172	  }
   173	
   174	  async function submitCategory(): Promise<void> {
   175	    setError(null)
   176	    setBusy(true)
   177	    try {
   178	      const saved = await saveExpenseCategory({
   179	        ...(editingCategoryId !== null ? { id: editingCategoryId } : {}),
   180	        name: categoryName.trim(),
   181	        kind: categoryKind,
   182	      })
   183	      await reloadFinance()
   184	      setCategoryName('')
   185	      setEditingCategoryId(null)
   186	      setCategoryKind('operasional')
   187	      showToast(`Kategori ${saved.name} tersimpan.`, 'success')
   188	    } catch (caught: unknown) {
   189	      showError(caught, 'Gagal menyimpan kategori.')
   190	    } finally {
   191	      setBusy(false)
   192	    }
   193	  }
   194	
   195	  async function toggleCategory(category: ExpenseCategory): Promise<void> {
   196	    setBusy(true)
   197	    try {
   198	      await setExpenseCategoryActive(category.id, !category.isActive)
   199	      await reloadFinance()
   200	      showToast(category.isActive ? 'Kategori dinonaktifkan.' : 'Kategori diaktifkan.', 'success')
   201	    } catch (caught: unknown) {
   202	      showError(caught, 'Gagal mengubah status kategori.')
   203	    } finally {
   204	      setBusy(false)
   205	    }
   206	  }
   207	
   208	  async function submitExpense(): Promise<void> {
   209	    setError(null)
   210	    const amount = selectedCategory?.kind === 'barang' ? goodsTotal : Number(expenseAmount)
   211	    if (!categoryId || !Number.isSafeInteger(amount) || amount <= 0) {
   212	      setError('Pilih kategori dan masukkan jumlah pengeluaran yang valid.')
   213	      return
   214	    }
   215	    const expenseItems =
   216	      selectedCategory?.kind === 'barang'
   217	        ? items.map((item) => ({
   218	            itemName: item.itemName.trim(),
   219	            quantity: Number(item.quantity),
   220	            unit: item.unit.trim(),
   221	            unitPrice: Number(item.unitPrice),
   222	          }))
   223	        : undefined
   224	    if (
   225	      expenseItems?.some(
   226	        (item) => !item.itemName || !item.unit || item.quantity < 1 || item.unitPrice < 0,
   227	      )
   228	    ) {
   229	      setError('Lengkapi nama, jumlah, satuan, dan harga setiap item barang.')
   230	      return
   231	    }
   232	    setBusy(true)
   233	    try {
   234	      await createExpense({
   235	        categoryId,
   236	        expenseDate,
   237	        amount,
   238	        description: description.trim(),
   239	        ...(vendorName.trim() ? { vendorName: vendorName.trim() } : {}),
   240	        ...(expenseItems ? { items: expenseItems } : {}),
   241	      })
   242	      await reloadFinance()
   243	      setExpenseAmount('')
   244	      setDescription('')
   245	      setVendorName('')
   246	      setItems([{ ...EMPTY_ITEM }])
   247	      showToast('Pengeluaran tercatat.', 'success')
   248	    } catch (caught: unknown) {
   249	      showError(caught, 'Gagal mencatat pengeluaran.')
   250	    } finally {
   251	      setBusy(false)
   252	    }
   253	  }
   254	
   255	  async function cancelExpense(expense: Expense): Promise<void> {
   256	    const reason = window.prompt(`Alasan membatalkan pengeluaran ${expense.description}:`)
   257	    if (reason === null) return
   258	    setBusy(true)
   259	    try {
   260	      await voidExpense(expense.id, reason)
   261	      await reloadFinance()
   262	      showToast('Pengeluaran dibatalkan dan tetap tersimpan di riwayat.', 'success')
   263	    } catch (caught: unknown) {
   264	      showError(caught, 'Gagal membatalkan pengeluaran.')
   265	    } finally {
   266	      setBusy(false)
   267	    }
   268	  }
   269	
   270	  async function submitHandover(): Promise<void> {
   271	    const amount = Number(handoverAmount)
   272	    if (!collectorId || !Number.isSafeInteger(amount) || amount <= 0) {
   273	      setError('Pilih petugas dan masukkan jumlah setoran yang valid.')
   274	      return
   275	    }
   276	    setError(null)
   277	    setBusy(true)
   278	    try {
   279	      await createCashHandover({
   280	        collectorId,
   281	        amount,
   282	        handedOverAt: handoverDate,
   283	        ...(handoverNote.trim() ? { note: handoverNote.trim() } : {}),
   284	      })
   285	      await reloadFinance()
   286	      setHandoverAmount('')
   287	      setHandoverNote('')
   288	      showToast('Setoran tunai berhasil dicatat.', 'success')
   289	    } catch (caught: unknown) {
   290	      showError(caught, 'Gagal mencatat setoran tunai.')
   291	    } finally {
   292	      setBusy(false)
   293	    }
   294	  }
   295	
   296	  async function cancelHandover(handover: CashHandover): Promise<void> {
   297	    const reason = window.prompt(`Alasan membatalkan setoran ${rupiah(handover.amount)}:`)
   298	    if (reason === null) return
   299	    setBusy(true)
   300	    try {
   301	      await voidCashHandover(handover.id, reason)
   302	      await reloadFinance()
   303	      showToast('Setoran dibatalkan dan saldo dihitung ulang.', 'success')
   304	    } catch (caught: unknown) {
   305	      showError(caught, 'Gagal membatalkan setoran.')
   306	    } finally {
   307	      setBusy(false)
   308	    }
   309	  }
   310	
   311	  async function loadReport(): Promise<void> {
   312	    setError(null)
   313	    setBusy(true)
   314	    try {
   315	      setReport(await fetchCashReport(reportStart, reportEnd))
   316	    } catch (caught: unknown) {
   317	      showError(caught, 'Gagal memuat laporan kas.')
   318	    } finally {
   319	      setBusy(false)
   320	    }
   321	  }
   322	
   323	  function editCategory(category: ExpenseCategory): void {
   324	    setEditingCategoryId(category.id)
   325	    setCategoryName(category.name)
   326	    setCategoryKind(category.kind)
   327	    setTab('Kategori')
   328	  }
   329	
   330	  return (
   331	    <div className="min-h-[calc(100dvh-3.5rem)] bg-surface pb-6">
   332	      <CurvedHeader>
   333	        <div className="flex items-center justify-between">
   334	          <button
   335	            type="button"
   336	            onClick={() => void navigate(APP_PATHS.admin)}
   337	            className="rounded-full bg-white/15 px-3 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-white"
   338	          >
   339	            ← Kembali
   340	          </button>
   341	          <h1 className="text-lg font-bold">Keuangan &amp; Pengeluaran</h1>
   342	        </div>
   343	        <p className="mt-1 text-xs font-medium">Catatan append-only · tanggal bisnis WIB</p>
   344	      </CurvedHeader>
   345	
   346	      <section className="relative -mt-7 px-4 pt-5">
   347	        <div
   348	          className="flex gap-2 overflow-x-auto rounded-2xl bg-white p-2 shadow-sm"
   349	          role="tablist"
   350	          aria-label="Menu keuangan"
   351	        >
   352	          {TAB_LABELS.map((label) => (
   353	            <button
   354	              key={label}
   355	              type="button"
   356	              role="tab"
   357	              aria-selected={tab === label}
   358	              onClick={() => {
   359	                setTab(label)
   360	              }}
   361	              className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold focus-visible:ring-2 focus-visible:ring-action ${tab === label ? 'bg-brand text-white' : 'bg-surface text-neutral-700'}`}
   362	            >
   363	              {label}
   364	            </button>
   365	          ))}
   366	        </div>
   367	
   368	        {error !== null ? (
   369	          <p role="alert" className="mt-3 rounded-xl bg-white p-3 text-sm text-status-kasbon">
   370	            {error}
   371	          </p>
   372	        ) : null}
   373	        {loading ? (
   374	          <p className="py-10 text-center text-sm text-neutral-500" aria-busy="true">
   375	            Memuat data keuangan…
   376	          </p>
   377	        ) : null}
   378	
   379	        {!loading && tab === 'Pengeluaran' ? (
   380	          <div className="mt-4 space-y-4">
   381	            <form
   382	              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
   383	              onSubmit={(event) => {
   384	                event.preventDefault()
   385	                void submitExpense()
   386	              }}
   387	            >
   388	              <h2 className="text-base font-bold">Catat Pengeluaran</h2>
   389	              <label
   390	                className="block text-xs font-medium text-neutral-700"
   391	                htmlFor="expense-category"
   392	              >
   393	                Kategori
   394	              </label>
   395	              <select
   396	                id="expense-category"
   397	                value={categoryId}
   398	                onChange={(event) => {
   399	                  setCategoryId(event.target.value)
   400	                }}
   401	                className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
   402	              >
   403	                <option value="">Pilih kategori aktif</option>
   404	                {categories
   405	                  .filter((category) => category.isActive)
   406	                  .map((category) => (
   407	                    <option key={category.id} value={category.id}>
   408	                      {category.name}
   409	                    </option>
   410	                  ))}
   411	              </select>
   412	              <div className="grid gap-3 sm:grid-cols-2">
   413	                <TextField
   414	                  name="expense-date"
   415	                  label="Tanggal (WIB)"
   416	                  value={expenseDate}
   417	                  onChange={setExpenseDate}
   418	                  showLabel
   419	                />
   420	                <TextField
   421	                  name="vendor-name"
   422	                  label="Nama toko/vendor (opsional)"
   423	                  value={vendorName}
   424	                  onChange={setVendorName}
   425	                  showLabel
   426	                />
   427	              </div>
   428	              <TextField
   429	                name="expense-description"
   430	                label="Keterangan"
   431	                value={description}
   432	                onChange={setDescription}
   433	                showLabel
   434	              />
   435	              {selectedCategory?.kind === 'barang' ? (
   436	                <div className="space-y-3 rounded-xl bg-surface p-3">
   437	                  <div className="flex items-center justify-between">
   438	                    <h3 className="text-sm font-bold">Rincian Barang</h3>
   439	                    <button
   440	                      type="button"
   441	                      onClick={() => {
   442	                        setItems((current) => [...current, { ...EMPTY_ITEM }])
   443	                      }}
   444	                      className="text-xs font-bold text-brand"
   445	                    >
   446	                      + Tambah item
   447	                    </button>
   448	                  </div>
   449	                  {items.map((item, index) => (
   450	                    <div
   451	                      key={`item-${index.toString()}`}
   452	                      className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2"
   453	                    >
   454	                      <TextField
   455	                        name={`item-name-${index.toString()}`}
   456	                        label="Nama item"
   457	                        value={item.itemName}
   458	                        onChange={(value) => {
   459	                          setItems((current) =>
   460	                            current.map((row, rowIndex) =>
   461	                              rowIndex === index ? { ...row, itemName: value } : row,
   462	                            ),
   463	                          )
   464	                        }}
   465	                        showLabel
   466	                      />
   467	                      <TextField
   468	                        name={`item-unit-${index.toString()}`}
   469	                        label="Satuan"
   470	                        value={item.unit}
   471	                        onChange={(value) => {
   472	                          setItems((current) =>
   473	                            current.map((row, rowIndex) =>
   474	                              rowIndex === index ? { ...row, unit: value } : row,
   475	                            ),
   476	                          )
   477	                        }}
   478	                        showLabel
   479	                      />
   480	                      <TextField
   481	                        name={`item-quantity-${index.toString()}`}
   482	                        label="Jumlah"
   483	                        value={item.quantity}
   484	                        onChange={(value) => {
   485	                          setItems((current) =>
   486	                            current.map((row, rowIndex) =>
   487	                              rowIndex === index ? { ...row, quantity: value } : row,
   488	                            ),
   489	                          )
   490	                        }}
   491	                        inputMode="numeric"
   492	                        showLabel
   493	                      />
   494	                      <TextField
   495	                        name={`item-price-${index.toString()}`}
   496	                        label="Harga satuan (Rp)"
   497	                        value={item.unitPrice}
   498	                        onChange={(value) => {
   499	                          setItems((current) =>
   500	                            current.map((row, rowIndex) =>
   501	                              rowIndex === index ? { ...row, unitPrice: value } : row,
   502	                            ),
   503	                          )
   504	                        }}
   505	                        inputMode="numeric"
   506	                        showLabel
   507	                      />
   508	                      {items.length > 1 ? (
   509	                        <button
   510	                          type="button"
   511	                          onClick={() => {
   512	                            setItems((current) =>
   513	                              current.filter((_, rowIndex) => rowIndex !== index),
   514	                            )
   515	                          }}
   516	                          className="justify-self-start text-xs font-semibold text-red-600"
   517	                        >
   518	                          Hapus item
   519	                        </button>
   520	                      ) : null}
   521	                    </div>
   522	                  ))}
   523	                  <p className="text-right text-sm font-bold">Total barang: {rupiah(goodsTotal)}</p>
   524	                </div>
   525	              ) : (
   526	                <TextField
   527	                  name="expense-amount"
   528	                  label="Jumlah (rupiah)"
   529	                  value={expenseAmount}
   530	                  onChange={setExpenseAmount}
   531	                  inputMode="numeric"
   532	                  showLabel
   533	                />
   534	              )}
   535	              <Button type="submit" label="Simpan Pengeluaran" loading={busy} />
   536	            </form>
   537	
   538	            <div className="space-y-2">
   539	              <h2 className="px-1 text-sm font-bold">Riwayat Pengeluaran</h2>
   540	              {expenses.length === 0 ? (
   541	                <p className="rounded-2xl bg-white p-4 text-sm text-neutral-500">
   542	                  Belum ada pengeluaran.
   543	                </p>
   544	              ) : (
   545	                expenses.map((expense) => (
   546	                  <article key={expense.id} className="rounded-2xl bg-white p-4 shadow-sm">
   547	                    <div className="flex flex-wrap items-start justify-between gap-2">
   548	                      <div>
   549	                        <p className="text-sm font-bold">{expense.description}</p>
   550	                        <p className="mt-1 text-xs text-neutral-600">
   551	                          {expense.category.name} · {expense.expenseDate.slice(0, 10)} ·{' '}
   552	                          {expense.vendorName ?? 'Tanpa vendor'}
   553	                        </p>
   554	                      </div>
   555	                      <p className="text-sm font-bold">{rupiah(expense.amount)}</p>
   556	                    </div>
   557	                    {expense.items.length > 0 ? (
   558	                      <p className="mt-2 text-xs text-neutral-600">
   559	                        {expense.items
   560	                          .map((item) => `${item.itemName} (${String(item.quantity)} ${item.unit})`)
   561	                          .join(' · ')}
   562	                      </p>
   563	                    ) : null}
   564	                    {expense.voidedAt !== null ? (
   565	                      <p className="mt-2 text-xs font-semibold text-red-600">
   566	                        Dibatalkan: {expense.voidReason}
   567	                      </p>
   568	                    ) : (
   569	                      <button
   570	                        type="button"
   571	                        disabled={busy}
   572	                        onClick={() => {
   573	                          void cancelExpense(expense)
   574	                        }}
   575	                        className="mt-3 text-xs font-bold text-red-600 disabled:opacity-50"
   576	                      >
   577	                        Void dengan alasan
   578	                      </button>
   579	                    )}
   580	                  </article>
   581	                ))
   582	              )}
   583	            </div>
   584	          </div>
   585	        ) : null}
   586	
   587	        {!loading && tab === 'Kategori' ? (
   588	          <div className="mt-4 space-y-4">
   589	            <form
   590	              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
   591	              onSubmit={(event) => {
   592	                event.preventDefault()
   593	                void submitCategory()
   594	              }}
   595	            >
   596	              <h2 className="text-base font-bold">
   597	                {editingCategoryId ? 'Ubah Kategori' : 'Tambah Kategori'}
   598	              </h2>
   599	              <TextField
   600	                name="category-name"
   601	                label="Nama kategori"
   602	                value={categoryName}
   603	                onChange={setCategoryName}
   604	                showLabel
   605	              />
   606	              <label className="block text-xs font-medium text-neutral-700" htmlFor="category-kind">
   607	                Jenis kategori
   608	              </label>
   609	              <select
   610	                id="category-kind"
   611	                value={categoryKind}
   612	                onChange={(event) => {
   613	                  setCategoryKind(event.target.value as ExpenseCategory['kind'])
   614	                }}
   615	                className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
   616	              >
   617	                <option value="barang">Barang (wajib rincian item)</option>
   618	                <option value="operasional">Operasional</option>
   619	                <option value="lainnya">Lainnya</option>
   620	              </select>
   621	              <div className="flex gap-2">
   622	                <Button
   623	                  type="submit"
   624	                  label={editingCategoryId ? 'Simpan Perubahan' : 'Tambah Kategori'}
   625	                  loading={busy}
   626	                />
   627	                {editingCategoryId ? (
   628	                  <Button
   629	                    label="Batal"
   630	                    variant="pill-green"
   631	                    onClick={() => {
   632	                      setEditingCategoryId(null)
   633	                      setCategoryName('')
   634	                    }}
   635	                  />
   636	                ) : null}
   637	              </div>
   638	            </form>
   639	            <div className="space-y-2">
   640	              {categories.map((category) => (
   641	                <article
   642	                  key={category.id}
   643	                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm"
   644	                >
   645	                  <div>
   646	                    <p className="text-sm font-bold">{category.name}</p>
   647	                    <p className="text-xs text-neutral-600">
   648	                      {category.kind} · {category.isActive ? 'Aktif' : 'Nonaktif'}
   649	                    </p>
   650	                  </div>
   651	                  <div className="flex gap-3 text-xs font-bold">
   652	                    <button
   653	                      type="button"
   654	                      disabled={busy}
   655	                      onClick={() => {
   656	                        editCategory(category)
   657	                      }}
   658	                      className="text-brand disabled:opacity-50"
   659	                    >
   660	                      Ubah
   661	                    </button>
   662	                    <button
   663	                      type="button"
   664	                      disabled={busy}
   665	                      onClick={() => {
   666	                        void toggleCategory(category)
   667	                      }}
   668	                      className="text-red-600 disabled:opacity-50"
   669	                    >
   670	                      {category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
   671	                    </button>
   672	                  </div>
   673	                </article>
   674	              ))}
   675	            </div>
   676	          </div>
   677	        ) : null}
   678	
   679	        {!loading && tab === 'Setoran Tunai' ? (
   680	          <div className="mt-4 space-y-4">
   681	            <form
   682	              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
   683	              onSubmit={(event) => {
   684	                event.preventDefault()
   685	                void submitHandover()
   686	              }}
   687	            >
   688	              <h2 className="text-base font-bold">Catat Setoran Petugas</h2>
   689	              <label
   690	                className="block text-xs font-medium text-neutral-700"
   691	                htmlFor="handover-collector"
   692	              >
   693	                Petugas
   694	              </label>
   695	              <select
   696	                id="handover-collector"
   697	                value={collectorId}
   698	                onChange={(event) => {
   699	                  setCollectorId(event.target.value)
   700	                }}
   701	                className="h-10 w-full rounded-full border border-neutral-200 bg-white px-4 text-sm"
   702	              >
   703	                <option value="">Pilih petugas</option>
   704	                {collectors.map((collector) => (
   705	                  <option key={collector.id} value={collector.id}>
   706	                    {collector.fullName}
   707	                  </option>
   708	                ))}
   709	              </select>
   710	              <div className="grid gap-3 sm:grid-cols-2">
   711	                <TextField
   712	                  name="handover-amount"
   713	                  label="Jumlah setoran (rupiah)"
   714	                  value={handoverAmount}
   715	                  onChange={setHandoverAmount}
   716	                  inputMode="numeric"
   717	                  showLabel
   718	                />
   719	                <TextField
   720	                  name="handover-date"
   721	                  label="Tanggal setoran (WIB)"
   722	                  value={handoverDate}
   723	                  onChange={setHandoverDate}
   724	                  showLabel
   725	                />
   726	              </div>
   727	              <TextField
   728	                name="handover-note"
   729	                label="Catatan (opsional)"
   730	                value={handoverNote}
   731	                onChange={setHandoverNote}
   732	                showLabel
   733	              />
   734	              <p className="text-xs text-neutral-500">
   735	                Jumlah setoran dicatat sesuai uang yang diterima; saldo negatif tidak diblokir.
   736	              </p>
   737	              <Button type="submit" label="Simpan Setoran" loading={busy} />
   738	            </form>
   739	
   740	            <section className="space-y-2">
   741	              <h2 className="px-1 text-sm font-bold">Saldo Tunai Petugas</h2>
   742	              {balances.map((balance) => (
   743	                <article
   744	                  key={balance.id}
   745	                  className="flex justify-between rounded-2xl bg-white p-4 shadow-sm"
   746	                >
   747	                  <div>
   748	                    <p className="text-sm font-bold">{balance.fullName}</p>
   749	                    <p className="text-xs text-neutral-600">
   750	                      Diterima {rupiah(balance.cashReceived)} · Disetor{' '}
   751	                      {rupiah(balance.cashDeposited)}
   752	                    </p>
   753	                  </div>
   754	                  <p className="text-sm font-bold">{rupiah(balance.balance)}</p>
   755	                  {balance.cashSources.length > 0 ? (
   756	                    <details className="mt-2">
   757	                      <summary className="cursor-pointer text-xs font-semibold text-brand">
   758	                        Rincian asal dana ({String(balance.cashSources.length)})
   759	                      </summary>
   760	                      <ul className="mt-2 space-y-1.5">
   761	                        {balance.cashSources.map((source) => (
   762	                          <li
   763	                            key={source.paymentId}
   764	                            className="rounded-lg bg-surface px-3 py-2 text-[11px] text-neutral-700"
   765	                          >
   766	                            <p className="font-semibold text-neutral-900">
   767	                              {source.house.ownerName} · RT {source.house.rt} · {source.house.gang}
   768	                            </p>
   769	                            <p>
   770	                              {rupiah(source.amount)} · {source.method} ·{' '}
   771	                              {source.verificationStatus} · {String(source.bagsCount ?? 0)} karung ·
   772	                              tagihan {rupiah(source.feeAmount)}
   773	                            </p>
   774	                            <p className="text-neutral-500">
   775	                              Jatuh tempo {formatWibDateLabel(new Date(source.dueDate))} · Diambil{' '}
   776	                              {source.pickedAt !== null
   777	                                ? `${formatWibDateLabel(new Date(source.pickedAt))}, ${formatWibTime(new Date(source.pickedAt))}`
   778	                                : '—'}{' '}
   779	                              · Dibayar {formatWibDateLabel(new Date(source.paidAt))},{' '}
   780	                              {formatWibTime(new Date(source.paidAt))}
   781	                            </p>
   782	                          </li>
   783	                        ))}
   784	                      </ul>
   785	                    </details>
   786	                  ) : null}
   787	                </article>
   788	              ))}
   789	            </section>
   790	            <section className="space-y-2">
   791	              <h2 className="px-1 text-sm font-bold">Riwayat Setoran</h2>
   792	              {handovers.map((handover) => (
   793	                <article
   794	                  key={handover.id}
   795	                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm"
   796	                >
   797	                  <div>
   798	                    <p className="text-sm font-bold">
   799	                      {handover.collector.fullName} · {rupiah(handover.amount)}
   800	                    </p>
   801	                    <p className="text-xs text-neutral-600">
   802	                      Tanggal setoran {formatWibDateLabel(new Date(handover.handedOverAt))},{' '}
   803	                      {formatWibTime(new Date(handover.handedOverAt))} ·{' '}
   804	                      {handover.note ?? 'Tanpa catatan'}
   805	                    </p>
   806	                    <p className="text-[10px] text-neutral-500">
   807	                      Dicatat {formatWibDateLabel(new Date(handover.createdAt))},{' '}
   808	                      {formatWibTime(new Date(handover.createdAt))}
   809	                    </p>
   810	                    {handover.voidedAt !== null ? (
   811	                      <p className="mt-1 text-xs font-semibold text-red-600">
   812	                        Dibatalkan: {handover.voidReason}
   813	                      </p>
   814	                    ) : null}
   815	                  </div>
   816	                  {handover.voidedAt === null ? (
   817	                    <button
   818	                      type="button"
   819	                      disabled={busy}
   820	                      onClick={() => {
   821	                        void cancelHandover(handover)
   822	                      }}
   823	                      className="text-xs font-bold text-red-600 disabled:opacity-50"
   824	                    >
   825	                      Void
   826	                    </button>
   827	                  ) : null}
   828	                </article>
   829	              ))}
   830	            </section>
   831	          </div>
   832	        ) : null}
   833	
   834	        {!loading && tab === 'Laporan Kas' ? (
   835	          <div className="mt-4 space-y-4">
   836	            <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
   837	              <h2 className="text-base font-bold">Laporan Kas · WIB</h2>
   838	              <div className="grid gap-3 sm:grid-cols-2">
   839	                <TextField
   840	                  name="report-start"
   841	                  label="Tanggal mulai"
   842	                  value={reportStart}
   843	                  onChange={setReportStart}
   844	                  showLabel
   845	                />
   846	                <TextField
   847	                  name="report-end"
   848	                  label="Tanggal akhir"
   849	                  value={reportEnd}
   850	                  onChange={setReportEnd}
   851	                  showLabel
   852	                />
   853	              </div>
   854	              <Button
   855	                label="Tampilkan Laporan"
   856	                loading={busy}
   857	                onClick={() => {
   858	                  void loadReport()
   859	                }}
   860	              />
   861	            </section>
   862	            {report !== null ? (
   863	              <>
   864	                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
   865	                  <Summary label="Pemasukan" amount={report.totalIncome} />
   866	                  <Summary label="Pengeluaran" amount={report.totalExpenses} />
   867	                  <Summary label="Saldo Periode" amount={report.balance} />
   868	                </div>
   869	                <section className="rounded-2xl bg-white p-4 shadow-sm">
   870	                  <h3 className="text-sm font-bold">Pemasukan per Petugas</h3>
   871	                  {report.incomeByCollector.length === 0 ? (
   872	                    <p className="mt-2 text-xs text-neutral-500">
   873	                      Belum ada pemasukan pada periode ini.
   874	                    </p>
   875	                  ) : (
   876	                    report.incomeByCollector.map((row) => (
   877	                      <div key={row.collectorId} className="mt-2 flex justify-between text-sm">
   878	                        <span>{row.collectorName}</span>
   879	                        <strong>{rupiah(row.amount)}</strong>
   880	                      </div>
   881	                    ))
   882	                  )}
   883	                  <h3 className="mt-5 text-sm font-bold">Pengeluaran per Kategori</h3>
   884	                  {report.expensesByCategory.length === 0 ? (
   885	                    <p className="mt-2 text-xs text-neutral-500">
   886	                      Belum ada pengeluaran pada periode ini.
   887	                    </p>
   888	                  ) : (
   889	                    report.expensesByCategory.map((row) => (
   890	                      <div key={row.categoryId} className="mt-2 flex justify-between text-sm">
   891	                        <span>
   892	                          {row.categoryName} ({row.count})
   893	                        </span>
   894	                        <strong>{rupiah(row.amount)}</strong>
   895	                      </div>
   896	                    ))
   897	                  )}
   898	                </section>
   899	                <section className="space-y-2">
   900	                  <h3 className="px-1 text-sm font-bold">Rincian Pengeluaran</h3>
   901	                  {report.expenses.map((expense) => (
   902	                    <article
   903	                      key={expense.id}
   904	                      className="flex justify-between rounded-2xl bg-white p-4 text-sm shadow-sm"
   905	                    >
   906	                      <span>
   907	                        {expense.description}
   908	                        <small className="mt-1 block text-xs text-neutral-500">
   909	                          {expense.expenseDate.slice(0, 10)} · {expense.category.name}
   910	                          {expense.voidedAt ? ' · VOID' : ''}
   911	                        </small>
   912	                      </span>
   913	                      <strong>{rupiah(expense.amount)}</strong>
   914	                    </article>
   915	                  ))}
   916	                </section>
   917	              </>
   918	            ) : null}
   919	          </div>
   920	        ) : null}
   921	      </section>
   922	    </div>
   923	  )
   924	}
   925	
   926	function Summary({ label, amount }: { label: string; amount: number }): React.ReactElement {
   927	  return (
   928	    <article className="rounded-2xl bg-white p-4 shadow-sm">
   929	      <p className="text-xs text-neutral-600">{label}</p>
   930	      <p className="mt-1 text-lg font-bold">{rupiah(amount)}</p>
   931	    </article>
   932	  )
   933	}
```

-----

## frontend/src/features/admin/financeApi.ts
path=frontend/src/features/admin/financeApi.ts | baris=193 | fungsi=finance-api | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { z } from 'zod'
     2	import { request } from '@/shared/api/http'
     3	
     4	export const expenseCategorySchema = z.object({
     5	  id: z.string(),
     6	  name: z.string(),
     7	  kind: z.enum(['barang', 'operasional', 'lainnya']),
     8	  isActive: z.boolean(),
     9	})
    10	
    11	export const expenseSchema = z.object({
    12	  id: z.string(),
    13	  expenseDate: z.string(),
    14	  amount: z.number().int(),
    15	  description: z.string(),
    16	  vendorName: z.string().nullable(),
    17	  voidedAt: z.string().nullable(),
    18	  voidReason: z.string().nullable(),
    19	  category: expenseCategorySchema,
    20	  items: z.array(
    21	    z.object({
    22	      id: z.string(),
    23	      itemName: z.string(),
    24	      quantity: z.number().int(),
    25	      unit: z.string(),
    26	      unitPrice: z.number().int(),
    27	      lineTotal: z.number().int(),
    28	    }),
    29	  ),
    30	})
    31	
    32	export const collectorSchema = z.object({
    33	  id: z.string(),
    34	  fullName: z.string(),
    35	})
    36	
    37	export const cashHandoverSchema = z.object({
    38	  id: z.string(),
    39	  amount: z.number().int(),
    40	  /** Waktu setoran / tanggal bisnis (timestamp WIB; date-only input → 00.00 WIB). */
    41	  handedOverAt: z.string(),
    42	  /** Waktu aktual pencatatan (createdAt), WIB. */
    43	  createdAt: z.string(),
    44	  note: z.string().nullable(),
    45	  voidedAt: z.string().nullable(),
    46	  voidReason: z.string().nullable(),
    47	  collector: collectorSchema,
    48	  receiver: collectorSchema,
    49	})
    50	
    51	export const cashSourceSchema = z.object({
    52	  paymentId: z.string(),
    53	  recordId: z.string(),
    54	  amount: z.number().int(),
    55	  method: z.string(),
    56	  verificationStatus: z.string(),
    57	  paidAt: z.string(),
    58	  note: z.string().nullable(),
    59	  pickupStatus: z.string(),
    60	  paymentStatus: z.string(),
    61	  pickedAt: z.string().nullable(),
    62	  dueDate: z.string(),
    63	  bagsCount: z.number().int().nullable(),
    64	  feeAmount: z.number().int(),
    65	  house: z.object({
    66	    id: z.string(),
    67	    ownerName: z.string(),
    68	    rt: z.string(),
    69	    gang: z.string(),
    70	    addressNote: z.string().nullable(),
    71	    routeOrder: z.number().int().nullable(),
    72	  }),
    73	})
    74	
    75	export const collectorBalanceSchema = z.object({
    76	  id: z.string(),
    77	  fullName: z.string(),
    78	  cashReceived: z.number().int(),
    79	  cashDeposited: z.number().int(),
    80	  balance: z.number().int(),
    81	  /** Rincian asal dana (Payment + PickupRecord + House). */
    82	  cashSources: z.array(cashSourceSchema),
    83	})
    84	
    85	export const cashReportSchema = z.object({
    86	  startDate: z.string(),
    87	  endDate: z.string(),
    88	  totalIncome: z.number().int(),
    89	  totalExpenses: z.number().int(),
    90	  balance: z.number().int(),
    91	  incomeByMethod: z.array(z.object({ method: z.string(), amount: z.number().int() })),
    92	  incomeByCollector: z.array(
    93	    z.object({ collectorId: z.string(), collectorName: z.string(), amount: z.number().int() }),
    94	  ),
    95	  expensesByCategory: z.array(
    96	    z.object({
    97	      categoryId: z.string(),
    98	      categoryName: z.string(),
    99	      amount: z.number().int(),
   100	      count: z.number().int(),
   101	    }),
   102	  ),
   103	  expenses: z.array(expenseSchema),
   104	})
   105	
   106	export type ExpenseCategory = z.infer<typeof expenseCategorySchema>
   107	export type Expense = z.infer<typeof expenseSchema>
   108	export type CashHandover = z.infer<typeof cashHandoverSchema>
   109	export type CollectorBalance = z.infer<typeof collectorBalanceSchema>
   110	export type CashSource = z.infer<typeof cashSourceSchema>
   111	export type CashReport = z.infer<typeof cashReportSchema>
   112	export type FinanceCollector = z.infer<typeof collectorSchema>
   113	
   114	export function fetchExpenseCategories(): Promise<ExpenseCategory[]> {
   115	  return request({ method: 'GET', url: '/expenses/categories' }, expenseCategorySchema.array())
   116	}
   117	
   118	export function saveExpenseCategory(data: {
   119	  id?: string
   120	  name: string
   121	  kind: ExpenseCategory['kind']
   122	}): Promise<ExpenseCategory> {
   123	  return request(
   124	    data.id
   125	      ? { method: 'PATCH', url: `/expenses/categories/${data.id}`, data }
   126	      : { method: 'POST', url: '/expenses/categories', data },
   127	    expenseCategorySchema,
   128	  )
   129	}
   130	
   131	export function setExpenseCategoryActive(id: string, isActive: boolean): Promise<ExpenseCategory> {
   132	  return request(
   133	    { method: 'PATCH', url: `/expenses/categories/${id}`, data: { isActive } },
   134	    expenseCategorySchema,
   135	  )
   136	}
   137	
   138	export function fetchExpenses(): Promise<Expense[]> {
   139	  return request({ method: 'GET', url: '/expenses' }, expenseSchema.array())
   140	}
   141	
   142	export function createExpense(data: {
   143	  categoryId: string
   144	  expenseDate: string
   145	  amount: number
   146	  description: string
   147	  vendorName?: string
   148	  items?: { itemName: string; quantity: number; unit: string; unitPrice: number }[]
   149	}): Promise<Expense> {
   150	  return request({ method: 'POST', url: '/expenses', data }, expenseSchema)
   151	}
   152	
   153	export function voidExpense(id: string, reason: string): Promise<Expense> {
   154	  return request({ method: 'PATCH', url: `/expenses/${id}/void`, data: { reason } }, expenseSchema)
   155	}
   156	
   157	export function fetchFinanceCollectors(): Promise<FinanceCollector[]> {
   158	  return request({ method: 'GET', url: '/admin/collectors' }, collectorSchema.array())
   159	}
   160	
