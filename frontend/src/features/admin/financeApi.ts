import { z } from 'zod'
import { request } from '@/shared/api/http'
import { cachedGet, invalidateCache } from '@/shared/api/requestCache'
import { fetchAdminCollectors } from './api'

const FINANCE_GET_TTL_MS = 90_000

function invalidateExpenseReads(): void {
  invalidateCache('/expenses')
  invalidateCache('/reports/cash')
}

export const expenseCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['barang', 'operasional', 'lainnya']),
  isActive: z.boolean(),
})

export const expenseSchema = z.object({
  id: z.string(),
  expenseDate: z.string(),
  amount: z.number().int(),
  description: z.string(),
  vendorName: z.string().nullable(),
  voidedAt: z.string().nullable(),
  voidReason: z.string().nullable(),
  category: expenseCategorySchema,
  items: z.array(
    z.object({
      id: z.string(),
      itemName: z.string(),
      quantity: z.number().int(),
      unit: z.string(),
      unitPrice: z.number().int(),
      lineTotal: z.number().int(),
    }),
  ),
})

export const expenseListSchema = z.object({
  data: expenseSchema.array(),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  hasMore: z.boolean(),
})

export const expenseSuggestionsSchema = z.object({
  items: z.array(
    z.object({
      itemName: z.string(),
      unit: z.string(),
      lastUnitPrice: z.number().int(),
      uses: z.number().int(),
    }),
  ),
  units: z.array(z.string()),
})

export const collectorSchema = z.object({
  id: z.string(),
  fullName: z.string(),
})

export const cashHandoverSchema = z.object({
  id: z.string(),
  amount: z.number().int(),
  /** Waktu setoran / tanggal bisnis (timestamp WIB; date-only input → 00.00 WIB). */
  handedOverAt: z.string(),
  /** Waktu aktual pencatatan (createdAt), WIB. */
  createdAt: z.string(),
  note: z.string().nullable(),
  voidedAt: z.string().nullable(),
  voidReason: z.string().nullable(),
  collector: collectorSchema,
  receiver: collectorSchema,
})

export const cashSourceSchema = z.object({
  paymentId: z.string(),
  recordId: z.string(),
  amount: z.number().int(),
  method: z.string(),
  verificationStatus: z.string(),
  paidAt: z.string(),
  note: z.string().nullable(),
  pickupStatus: z.string(),
  paymentStatus: z.string(),
  pickedAt: z.string().nullable(),
  dueDate: z.string(),
  bagsCount: z.number().int().nullable(),
  feeAmount: z.number().int(),
  house: z.object({
    id: z.string(),
    ownerName: z.string(),
    rt: z.string(),
    gang: z.string(),
    addressNote: z.string().nullable(),
    routeOrder: z.number().int().nullable(),
  }),
})

export const collectorBalanceSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  cashReceived: z.number().int(),
  cashDeposited: z.number().int(),
  balance: z.number().int(),
  /** Rincian asal dana (Payment + PickupRecord + House). */
  cashSources: z.array(cashSourceSchema),
})

export const cashReportSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  totalIncome: z.number().int(),
  totalExpenses: z.number().int(),
  balance: z.number().int(),
  incomeByMethod: z.array(z.object({ method: z.string(), amount: z.number().int() })),
  incomeByCollector: z.array(
    z.object({ collectorId: z.string(), collectorName: z.string(), amount: z.number().int() }),
  ),
  expensesByCategory: z.array(
    z.object({
      categoryId: z.string(),
      categoryName: z.string(),
      amount: z.number().int(),
      count: z.number().int(),
    }),
  ),
  purchasesByItem: z
    .array(
      z.object({
        itemName: z.string(),
        unit: z.string(),
        quantity: z.number().int(),
        amount: z.number().int(),
        expenseCount: z.number().int(),
        avgUnitPrice: z.number().int(),
      }),
    )
    .default([]),
  itemizedAmount: z.number().int().default(0),
  expenses: z.array(expenseSchema),
})

export type ExpenseCategory = z.infer<typeof expenseCategorySchema>
export type Expense = z.infer<typeof expenseSchema>
export type ExpenseList = z.infer<typeof expenseListSchema>
export type ExpenseSuggestion = z.infer<typeof expenseSuggestionsSchema>['items'][number]
export type CashHandover = z.infer<typeof cashHandoverSchema>
export type CollectorBalance = z.infer<typeof collectorBalanceSchema>
export type CashSource = z.infer<typeof cashSourceSchema>
export type CashReport = z.infer<typeof cashReportSchema>
export type FinanceCollector = z.infer<typeof collectorSchema>

export function fetchExpenseCategories(): Promise<ExpenseCategory[]> {
  return request({ method: 'GET', url: '/expenses/categories' }, expenseCategorySchema.array())
}

export function saveExpenseCategory(data: {
  id?: string
  name: string
  kind: ExpenseCategory['kind']
}): Promise<ExpenseCategory> {
  return request(
    data.id
      ? { method: 'PATCH', url: `/expenses/categories/${data.id}`, data }
      : { method: 'POST', url: '/expenses/categories', data },
    expenseCategorySchema,
  )
}

export function setExpenseCategoryActive(id: string, isActive: boolean): Promise<ExpenseCategory> {
  return request(
    { method: 'PATCH', url: `/expenses/categories/${id}`, data: { isActive } },
    expenseCategorySchema,
  )
}

export interface ExpenseListQuery {
  q?: string
  categoryId?: string
  status?: 'semua' | 'aktif' | 'void'
  startDate?: string
  endDate?: string
  page?: number
  pageSize?: number
}

export function fetchExpenses(params: ExpenseListQuery = {}): Promise<ExpenseList> {
  return cachedGet({ method: 'GET', url: '/expenses', params }, expenseListSchema, {
    ttl: FINANCE_GET_TTL_MS,
  })
}

export function fetchExpenseSuggestions(): Promise<z.infer<typeof expenseSuggestionsSchema>> {
  return cachedGet({ method: 'GET', url: '/expenses/suggestions' }, expenseSuggestionsSchema, {
    ttl: FINANCE_GET_TTL_MS,
  })
}

export interface ExpensePayload {
  categoryId: string
  expenseDate: string
  amount: number
  description: string
  vendorName?: string
  items?: { itemName: string; quantity: number; unit: string; unitPrice: number }[]
}

export function createExpense(data: ExpensePayload): Promise<Expense> {
  return request({ method: 'POST', url: '/expenses', data }, expenseSchema).then((expense) => {
    invalidateExpenseReads()
    return expense
  })
}

export function updateExpense(id: string, data: ExpensePayload): Promise<Expense> {
  return request({ method: 'PATCH', url: `/expenses/${id}`, data }, expenseSchema).then(
    (expense) => {
      invalidateExpenseReads()
      return expense
    },
  )
}

export function deleteExpense(id: string): Promise<Expense> {
  return request({ method: 'DELETE', url: `/expenses/${id}` }, expenseSchema).then((expense) => {
    invalidateExpenseReads()
    return expense
  })
}

export function voidExpense(id: string, reason: string): Promise<Expense> {
  return request(
    { method: 'PATCH', url: `/expenses/${id}/void`, data: { reason } },
    expenseSchema,
  ).then((expense) => {
    invalidateExpenseReads()
    return expense
  })
}

export async function fetchFinanceCollectors(): Promise<FinanceCollector[]> {
  const collectors = await fetchAdminCollectors()
  return collectors.map(({ id, fullName }) => ({ id, fullName }))
}

export function fetchCashHandovers(): Promise<CashHandover[]> {
  return request({ method: 'GET', url: '/cash-handovers' }, cashHandoverSchema.array())
}

export function createCashHandover(data: {
  collectorId: string
  amount: number
  handedOverAt: string
  note?: string
}): Promise<CashHandover> {
  return request({ method: 'POST', url: '/cash-handovers', data }, cashHandoverSchema)
}

export function voidCashHandover(id: string, reason: string): Promise<CashHandover> {
  return request(
    { method: 'PATCH', url: `/cash-handovers/${id}/void`, data: { reason } },
    cashHandoverSchema,
  )
}

export function fetchCollectorBalances(): Promise<CollectorBalance[]> {
  return request(
    { method: 'GET', url: '/reports/collector-balances' },
    collectorBalanceSchema.array(),
  )
}

export function fetchCashReport(startDate: string, endDate: string): Promise<CashReport> {
  return cachedGet(
    { method: 'GET', url: '/reports/cash', params: { startDate, endDate } },
    cashReportSchema,
    { ttl: FINANCE_GET_TTL_MS },
  )
}
