import type { Ingredient } from '../types'

// The fridge keeps a display-oriented unit of "each" while the grocery list
// represents countable ingredients with an empty unit. Keep the translation at
// this boundary so the grocery list can continue to own its own merge rules.
export interface FridgeItemForGrocery {
  name: string
  quantity: number
  unit: string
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
