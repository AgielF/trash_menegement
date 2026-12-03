import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchExpenses, type Expense, type ExpenseListQuery } from '../financeApi'

export interface ExpenseHistoryFilters {
  q: string
  categoryId: string
  status: 'semua' | 'aktif' | 'void'
  startDate: string
  endDate: string
}

const DEFAULT_FILTERS: ExpenseHistoryFilters = {
  q: '',
  categoryId: '',
  status: 'semua',
  startDate: '',
  endDate: '',
}
const PAGE_SIZE = 20

function toQuery(filters: ExpenseHistoryFilters, page: number): ExpenseListQuery {
  return {
    ...(filters.q.trim() ? { q: filters.q.trim() } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    status: filters.status,
    ...(filters.startDate ? { startDate: filters.startDate } : {}),
    ...(filters.endDate ? { endDate: filters.endDate } : {}),
    page,
    pageSize: PAGE_SIZE,
  }
}

function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : 'Gagal memuat riwayat pengeluaran.'
}

export function useExpenseHistory() {
  const [draftFilters, setDraftFilters] = useState<ExpenseHistoryFilters>({ ...DEFAULT_FILTERS })
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const appliedFilters = useRef<ExpenseHistoryFilters>({ ...DEFAULT_FILTERS })
  const didInitialLoad = useRef(false)
  const requestId = useRef(0)

  const loadPage = useCallback(
    async (targetPage: number, append: boolean, filters: ExpenseHistoryFilters): Promise<void> => {
      const requestVersion = ++requestId.current
      setLoading(true)
      setError(null)
      try {
        const result = await fetchExpenses(toQuery(filters, targetPage))
        if (requestVersion !== requestId.current) return
        setExpenses((current) => (append ? [...current, ...result.data] : result.data))
        setPage(result.page)
        setHasMore(result.hasMore)
        setTotal(result.total)
      } catch (caught: unknown) {
        if (requestVersion !== requestId.current) return
        setError(errorMessage(caught))
      } finally {
        if (requestVersion === requestId.current) setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    if (didInitialLoad.current) return
    didInitialLoad.current = true
    void loadPage(1, false, appliedFilters.current)
  }, [loadPage])

  const applyFilters = useCallback((): void => {
    const nextFilters = { ...draftFilters }
    appliedFilters.current = nextFilters
    setExpenses([])
    void loadPage(1, false, nextFilters)
  }, [draftFilters, loadPage])

  const resetFilters = useCallback((): void => {
    const nextFilters = { ...DEFAULT_FILTERS }
    setDraftFilters(nextFilters)
    appliedFilters.current = nextFilters
    setExpenses([])
    void loadPage(1, false, nextFilters)
  }, [loadPage])

  const loadMore = useCallback((): void => {
    if (!loading && hasMore) {
      void loadPage(page + 1, true, appliedFilters.current)
    }
  }, [hasMore, loadPage, loading, page])

  const reload = useCallback((): Promise<void> => {
    return loadPage(1, false, appliedFilters.current)
  }, [loadPage])

  return {
    draftFilters,
    setDraftFilters,
    expenses,
    page,
    hasMore,
    total,
    loading,
    error,
    applyFilters,
    resetFilters,
    loadMore,
    reload,
  }
}
