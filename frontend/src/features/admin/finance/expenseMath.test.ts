import { describe, expect, it } from 'vitest'
import {
  calculateExpenseItemsTotal,
  normalizeExpenseItems,
  normalizeExpenseItemText,
} from './expenseMath'

describe('expenseMath', () => {
  it('calculates line totals and rejects unsafe totals', () => {
    expect(
      calculateExpenseItemsTotal([
        { itemName: 'Karung', quantity: '2', unit: 'pcs', unitPrice: '1500' },
        { itemName: 'Tali', quantity: '1', unit: 'roll', unitPrice: '1000' },
      ]),
    ).toBe(4000)
    expect(
      calculateExpenseItemsTotal([
        { itemName: 'Karung', quantity: '1000000', unit: 'pcs', unitPrice: '2148' },
      ]),
    ).toBe(0)
    expect(
      calculateExpenseItemsTotal([
        { itemName: 'Karung', quantity: '0', unit: 'pcs', unitPrice: '1500' },
      ]),
    ).toBe(0)
  })

  it('trims and collapses whitespace without changing letter case', () => {
    expect(normalizeExpenseItemText('  Karung   Besar  ')).toBe('Karung Besar')
    expect(
      normalizeExpenseItems([
        { itemName: '  Karung   Besar ', quantity: '2', unit: ' pcs  besar ', unitPrice: '1500' },
      ]),
    ).toEqual([{ itemName: 'Karung Besar', quantity: 2, unit: 'pcs besar', unitPrice: 1500 }])
  })
})
