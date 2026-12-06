export interface ExpenseItemForAggregation {
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  expenseId: string;
  createdAt: Date;
}

export interface PurchaseByItem {
  itemName: string;
  unit: string;
  quantity: number;
  amount: number;
  expenseCount: number;
  avgUnitPrice: number;
}

export interface ExpenseItemSuggestion {
  itemName: string;
  unit: string;
  lastUnitPrice: number;
  uses: number;
}

interface TextVariant {
  count: number;
  latestAt: number;
  display: string;
}

interface ItemGroup {
  itemNames: Map<string, TextVariant>;
  units: Map<string, TextVariant>;
  quantity: number;
  amount: number;
  uses: number;
  expenseIds: Set<string>;
  latestAt: number;
  lastUnitPrice: number;
}

export interface ExpenseItemAggregation {
  purchasesByItem: PurchaseByItem[];
  suggestions: ExpenseItemSuggestion[];
  units: string[];
  itemizedAmount: number;
}

export function normalizeExpenseItemText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizedKey(value: string): string {
  return normalizeExpenseItemText(value).toLocaleLowerCase('id-ID');
}

function recordVariant(
  variants: Map<string, TextVariant>,
  key: string,
  display: string,
  createdAt: number,
): void {
  const variant = variants.get(key) ?? {
    count: 0,
    latestAt: createdAt,
    display,
  };
  variant.count += 1;
  if (
    createdAt > variant.latestAt ||
    (createdAt === variant.latestAt &&
      display.localeCompare(variant.display) < 0)
  ) {
    variant.latestAt = createdAt;
    variant.display = display;
  }
  variants.set(key, variant);
}

function preferredVariant(variants: Map<string, TextVariant>): string {
  return (
    [...variants.values()].sort(
      (a, b) => b.count - a.count || b.latestAt - a.latestAt,
    )[0]?.display ?? ''
  );
}

export function aggregateExpenseItems(
  items: readonly ExpenseItemForAggregation[],
): ExpenseItemAggregation {
  const groups = new Map<string, ItemGroup>();
  const unitVariants = new Map<string, Map<string, TextVariant>>();
  let itemizedAmount = 0;

  for (const item of items) {
    const itemName = normalizeExpenseItemText(item.itemName);
    const unit = normalizeExpenseItemText(item.unit);
    const itemNameKey = normalizedKey(itemName);
    const unitKey = normalizedKey(unit);
    const key = `${itemNameKey}|${unitKey}`;
    const createdAt = item.createdAt.getTime();
    const group = groups.get(key) ?? {
      itemNames: new Map<string, TextVariant>(),
      units: new Map<string, TextVariant>(),
      quantity: 0,
      amount: 0,
      uses: 0,
      expenseIds: new Set<string>(),
      latestAt: createdAt,
      lastUnitPrice: item.unitPrice,
    };

    recordVariant(group.itemNames, itemName, itemName, createdAt);
    recordVariant(group.units, unit, unit, createdAt);
    const variantsForUnit =
      unitVariants.get(unitKey) ?? new Map<string, TextVariant>();
    recordVariant(variantsForUnit, unit, unit, createdAt);
    unitVariants.set(unitKey, variantsForUnit);
    group.quantity += item.quantity;
    group.amount += item.lineTotal;
    group.uses += 1;
    group.expenseIds.add(item.expenseId);
    if (createdAt > group.latestAt) {
      group.latestAt = createdAt;
      group.lastUnitPrice = item.unitPrice;
    }
    groups.set(key, group);
    itemizedAmount += item.lineTotal;
  }

  const groupedItems = [...groups.values()];
  const purchasesByItem = groupedItems
    .map((group) => ({
      itemName: preferredVariant(group.itemNames),
      unit: preferredVariant(group.units),
      quantity: group.quantity,
      amount: group.amount,
      expenseCount: group.expenseIds.size,
      avgUnitPrice:
        group.quantity > 0 ? Math.round(group.amount / group.quantity) : 0,
    }))
    .sort(
      (a, b) =>
        b.amount - a.amount || a.itemName.localeCompare(b.itemName, 'id-ID'),
    );

  const suggestions = groupedItems
    .map((group) => ({
      itemName: preferredVariant(group.itemNames),
      unit: preferredVariant(group.units),
      lastUnitPrice: group.lastUnitPrice,
      uses: group.uses,
      latestAt: group.latestAt,
    }))
    .sort(
      (a, b) =>
        b.uses - a.uses ||
        b.latestAt - a.latestAt ||
        a.itemName.localeCompare(b.itemName, 'id-ID'),
    )
    .slice(0, 100)
    .map(({ latestAt: _latestAt, ...suggestion }) => suggestion);

  const units = [...unitVariants.entries()]
    .map(([key, variants]) => ({
      key,
      count: [...variants.values()].reduce(
        (sum, variant) => sum + variant.count,
        0,
      ),
      latestAt: Math.max(
        ...[...variants.values()].map((variant) => variant.latestAt),
      ),
      display: preferredVariant(variants),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.latestAt - a.latestAt ||
        a.key.localeCompare(b.key, 'id-ID'),
    )
    .map((unit) => unit.display);

  return { purchasesByItem, suggestions, units, itemizedAmount };
}
