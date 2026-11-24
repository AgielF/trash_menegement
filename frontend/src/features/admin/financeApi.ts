import { z } from 'zod'
import { request } from '@/shared/api/http'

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

export const collectorSchema = z.object({
  id: z.string(),
  fullName: z.string(),
})

export const cashHandoverSchema = z.object({
  id: z.string(),
  amount: z.number().int(),
  handedOverAt: z.string(),
  note: z.string().nullable(),
  voidedAt: z.string().nullable(),
  voidReason: z.string().nullable(),
  collector: collectorSchema,
  receiver: collectorSchema,
})

export const collectorBalanceSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  cashReceived: z.number().int(),
  cashDeposited: z.number().int(),
  balance: z.number().int(),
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
  expenses: z.array(expenseSchema),
})

export type ExpenseCategory = z.infer<typeof expenseCategorySchema>
export type Expense = z.infer<typeof expenseSchema>
export type CashHandover = z.infer<typeof cashHandoverSchema>
export type CollectorBalance = z.infer<typeof collectorBalanceSchema>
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

export function fetchExpenses(): Promise<Expense[]> {
  return request({ method: 'GET', url: '/expenses' }, expenseSchema.array())
}

export function createExpense(data: {
  categoryId: string
  expenseDate: string
  amount: number
  description: string
  vendorName?: string
  items?: { itemName: string; quantity: number; unit: string; unitPrice: number }[]
}): Promise<Expense> {
  return request({ method: 'POST', url: '/expenses', data }, expenseSchema)
}

export function voidExpense(id: string, reason: string): Promise<Expense> {
  return request({ method: 'PATCH', url: `/expenses/${id}/void`, data: { reason } }, expenseSchema)
}

export function fetchFinanceCollectors(): Promise<FinanceCollector[]> {
  return request({ method: 'GET', url: '/admin/collectors' }, collectorSchema.array())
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
  return request(
    { method: 'GET', url: '/reports/cash', params: { startDate, endDate } },
    cashReportSchema,
  )
}
