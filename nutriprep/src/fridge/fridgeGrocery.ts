import type { Ingredient } from '../types'

// The fridge keeps a display-oriented unit of "each" while the grocery list
// represents countable ingredients with an empty unit. Keep the translation at
// this boundary so the grocery list can continue to own its own merge rules.
export interface FridgeItemForGrocery {
  name: string
  quantity: number
  unit: string
}

interface FridgeItemWithId {
  id: number
}

interface FridgeItemWithQuantity extends FridgeItemWithId {
  quantity: number
}

export function toGroceryIngredients(
  items: FridgeItemForGrocery[],
): Ingredient[] {
  return items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unit: item.unit === 'each' ? '' : item.unit,
  }))
}

export function createGroceryQuantityInputs<T extends FridgeItemWithQuantity>(
  items: T[],
): Record<number, string> {
  return items.reduce<Record<number, string>>((quantities, item) => {
    quantities[item.id] = String(item.quantity)
    return quantities
  }, {})
}

export function parsePositiveQuantity(value: string): number | null {
  const quantity = Number(value)
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null
}

export function removeFridgeItem<T extends FridgeItemWithId>(
  items: T[],
  selectedIds: number[],
  itemId: number,
): { items: T[]; selectedIds: number[] } {
  return {
    items: items.filter((item) => item.id !== itemId),
    selectedIds: selectedIds.filter((id) => id !== itemId),
  }
}
