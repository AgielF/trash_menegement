import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchExpenseSuggestions, type ExpenseSuggestion } from '../financeApi'

const DEFAULT_UNITS = ['pcs', 'kg', 'lembar', 'buah', 'pak', 'liter']

export function useExpenseSuggestions() {
  const [items, setItems] = useState<ExpenseSuggestion[]>([])
  const [units, setUnits] = useState<string[]>(DEFAULT_UNITS)
  const didInitialLoad = useRef(false)

  const reload = useCallback(async (): Promise<void> => {
    try {
      const suggestions = await fetchExpenseSuggestions()
      setItems(suggestions.items)
      const seenUnits = new Set(DEFAULT_UNITS.map((unit) => unit.toLocaleLowerCase('id-ID')))
      const mergedUnits = [...DEFAULT_UNITS]
      for (const unit of suggestions.units) {
        const key = unit.toLocaleLowerCase('id-ID')
        if (!seenUnits.has(key)) {
          seenUnits.add(key)
          mergedUnits.push(unit)
        }
      }
      setUnits(mergedUnits)
    } catch (caught: unknown) {
      console.warn('[admin/finance] saran barang tidak tersedia:', caught)
    }
  }, [])

  useEffect(() => {
    if (didInitialLoad.current) return
    didInitialLoad.current = true
    void reload()
  }, [reload])

  return { items, units, reload }
}
