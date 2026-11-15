import type { GroceryItem, Ingredient, Recipe } from '../types'

// Normalize an ingredient name for comparison: lowercase, trimmed, and with
// internal whitespace collapsed. This is what lets "Eggs" and "eggs " combine.
//
// TODO (team decision): plural handling. Right now "egg" and "eggs" are treated
// as DIFFERENT ingredients. The proposal flags this as a known risk, so the fix
// is to keep the dataset consistent (always write "eggs") OR agree on a stemming
// rule here. We deliberately do NOT guess, to avoid wrong matches like
// "hummus" -> "hummu".
export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

// Normalize a unit for comparison. Empty/unitless stays empty.
export function normalizeUnit(unit: string): string {
  return unit.trim().toLowerCase()
}

// Two ingredients combine only when their normalized name AND unit both match.
// We never convert between units (e.g. cups <-> grams), per the project scope:
// prefer two correct separate lines over one incorrect total.
function combineKey(ingredient: Ingredient): string {
  return `${normalizeName(ingredient.name)}|${normalizeUnit(ingredient.unit)}`
}

// Build one combined grocery list from all the recipes currently planned.
// Compatible ingredients (same normalized name + unit) have their quantities
// summed; incompatible ones stay separate. An empty plan yields an empty list.
//
// FUTURE (fridge/pantry screen): add an optional `owned: GroceryItem[]`
// parameter and, as a final step, subtract owned quantities by matching
// combineKey (needed = required - owned, floored at 0, dropping items that
// reach 0). Because the whole list is derived here, that's the single place to
// wire in "what we already have".
export function buildGroceryList(recipes: Recipe[]): GroceryItem[] {
  const combined = new Map<string, GroceryItem>()

  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      const key = combineKey(ingredient)
      const existing = combined.get(key)
      if (existing) {
        existing.quantity += ingredient.quantity
        if (ingredient.source) {
          existing.recipes = existing.recipes ?? []
          if (!existing.recipes.includes(ingredient.source)) {
            existing.recipes.push(ingredient.source)
          }
        }
      } else {
        // Keep the first-seen original spelling for display.
        combined.set(key, {
          name: ingredient.name.trim(),
          quantity: ingredient.quantity,
          unit: ingredient.unit.trim(),
          ...(ingredient.source ? { recipes: [ingredient.source] } : {}),
        })
      }
    }
  }

  return [...combined.values()].sort((a, b) => a.name.localeCompare(b.name))
}

// Format a grocery item for display, e.g. "5 eggs", "2 cups rice", "1 onion".
export function formatGroceryItem(item: GroceryItem): string {
  const unit = item.unit ? `${item.unit} ` : ''
  return `${item.quantity} ${unit}${item.name}`
}
