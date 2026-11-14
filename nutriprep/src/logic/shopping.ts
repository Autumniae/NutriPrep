import type { GroceryItem } from '../types'
import { normalizeName } from './groceryList'
import { convert } from './units'
import { PACKAGING } from '../data/packaging'

// A grocery item plus how many store packages to buy for it.
export interface ShoppingItem extends GroceryItem {
  // Number of packages to buy, or null when we can't work it out (no packaging
  // data, or the recipe unit can't be converted to the package unit).
  buyCount: number | null
  // What one package is called, e.g. "dozen", "stick" ('' = sold individually).
  buyLabel: string
}

// Work out how many packages to buy for a single combined ingredient.
export function toShoppingItem(item: GroceryItem): ShoppingItem {
  const pkg = PACKAGING[normalizeName(item.name)]
  if (!pkg) {
    return { ...item, buyCount: null, buyLabel: '' }
  }

  const amountInPackageUnit = convert(item.quantity, item.unit, pkg.unit)
  if (amountInPackageUnit === null) {
    // Recipe unit and package unit aren't compatible (e.g. volume vs weight).
    // Don't guess — leave the buy amount unknown.
    return { ...item, buyCount: null, buyLabel: pkg.label }
  }

  const buyCount = Math.max(1, Math.ceil(amountInPackageUnit / pkg.size))
  return { ...item, buyCount, buyLabel: pkg.label }
}

export function toShoppingItems(items: GroceryItem[]): ShoppingItem[] {
  return items.map(toShoppingItem)
}

// Format the "Buy" column, e.g. "1 dozen", "2 sticks", "3" (individual), "—".
export function formatBuy(item: ShoppingItem): string {
  // No standard package size for this ingredient — just buy what's needed.
  if (item.buyCount === null) return formatNeed(item)
  if (!item.buyLabel) return String(item.buyCount)
  // Naive pluralization is fine for these labels; "dozen" stays "dozen".
  const label =
    item.buyCount > 1 && item.buyLabel !== 'dozen'
      ? `${item.buyLabel}s`
      : item.buyLabel
  return `${item.buyCount} ${label}`
}

// Format the "Need" column (the amount the recipes actually call for).
export function formatNeed(item: GroceryItem): string {
  return item.unit ? `${item.quantity} ${item.unit}` : String(item.quantity)
}
