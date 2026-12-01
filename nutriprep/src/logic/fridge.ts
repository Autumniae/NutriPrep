import type { Ingredient } from '../types'
import { CATEGORY_ORDER, type Category } from '../data/ingredientCategories'
import { normalizeName } from './groceryList'

// Reads the fridge screen's saved contents and works out, for a set of recipe
// ingredients, what you still need to buy after accounting for what you own.
//
// The fridge screen (FridgeView) saves to this localStorage key as
// { items: { name, quantity, unit, ... }[], ... }. We only read it — we never
// write to it. If the fridge team changes this format, update FRIDGE_KEY/shape.
const FRIDGE_KEY = 'nutriprep:fridge:v1'

export interface FridgeItem {
  name: string
  quantity: number
  unit: string
  /** Optional for compatibility with inventory written before categories existed. */
  category?: Category
}

function isFridgeCategory(value: unknown): value is Category {
  return (
    typeof value === 'string' &&
    CATEGORY_ORDER.includes(value as Category)
  )
}

export function readFridge(): FridgeItem[] {
  try {
    const raw = localStorage.getItem(FRIDGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as { items?: unknown }
    if (!Array.isArray(parsed.items)) return []
    return parsed.items
      .filter(
        (i): i is {
          name: string
          quantity: number
          unit?: string
          category?: unknown
        } =>
          !!i &&
          typeof (i as { name?: unknown }).name === 'string' &&
          typeof (i as { quantity?: unknown }).quantity === 'number',
      )
      .map((i) => {
        const category = isFridgeCategory(i.category) ? i.category : undefined

        return {
          name: i.name,
          quantity: i.quantity,
          unit: typeof i.unit === 'string' ? i.unit : '',
          ...(category ? { category } : {}),
        }
      })
  } catch {
    return []
  }
}

// "each" (fridge) and "" (recipe, countable) mean the same thing.
function unitKey(unit: string): string {
  const u = unit.trim().toLowerCase()
  return u === 'each' ? '' : u
}

export type LineStatus = 'buy' | 'have-enough' | 'have-some'

export interface GroceryPlanLine {
  name: string
  needed: Ingredient // what the recipe calls for
  status: LineStatus
  // The amount to actually buy (present unless status is 'have-enough').
  buy?: Ingredient
  // What the fridge has, when it has a match (for the preview).
  owned?: { quantity: number; unit: string }
}

// For each recipe ingredient, decide buy / already-have-enough / have-some.
export function planAgainstFridge(
  recipeIngredients: Ingredient[],
  fridge: FridgeItem[],
): GroceryPlanLine[] {
  return recipeIngredients.map((needed) => {
    const match = fridge.find(
      (f) => normalizeName(f.name) === normalizeName(needed.name),
    )

    // Not in the fridge → buy the full amount.
    if (!match) return { name: needed.name, needed, status: 'buy', buy: needed }

    const owned = { quantity: match.quantity, unit: match.unit }

    // In the fridge but units can't be compared → buy full, but flag it.
    if (unitKey(match.unit) !== unitKey(needed.unit)) {
      return { name: needed.name, needed, status: 'have-some', buy: needed, owned }
    }

    // Same unit → subtract what we own.
    const remaining = needed.quantity - match.quantity
    if (remaining <= 0) {
      return { name: needed.name, needed, status: 'have-enough', owned }
    }
    return {
      name: needed.name,
      needed,
      status: 'buy',
      buy: { name: needed.name, quantity: remaining, unit: needed.unit },
      owned,
    }
  })
}
