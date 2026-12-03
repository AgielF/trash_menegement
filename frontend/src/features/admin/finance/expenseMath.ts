export interface ExpenseItemDraft {
  itemName: string
  quantity: string
  unit: string
  unitPrice: string
}

export function normalizeExpenseItemText(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function calculateExpenseItemsTotal(items: readonly ExpenseItemDraft[]): number {
  let total = 0
  for (const item of items) {
    const quantity = Number(item.quantity)
    const unitPrice = Number(item.unitPrice)
    const lineTotal = quantity * unitPrice
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !Number.isSafeInteger(unitPrice) ||
      unitPrice < 0 ||
      !Number.isSafeInteger(lineTotal)
    ) {
      return 0
    }
    total += lineTotal
    if (!Number.isSafeInteger(total) || total > 2_147_483_647) return 0
  }
  return total
}

export function normalizeExpenseItems(items: readonly ExpenseItemDraft[]) {
  return items.map((item) => ({
    itemName: normalizeExpenseItemText(item.itemName),
    quantity: Number(item.quantity),
    unit: normalizeExpenseItemText(item.unit),
    unitPrice: Number(item.unitPrice),
  }))
}
