import type { GroceryItem } from '../types'
import { normalizeName, normalizeUnit } from './groceryList'
import { convert } from './units'
import { categoryOf } from './categories'

// Writes collected grocery items back into the Fridge screen's storage so that
// checking items off the grocery list "stocks" the fridge.
//
// IMPORTANT: FridgeView (Lily's screen) validates every stored item on load and
// SILENTLY DROPS any item whose `unit` is not one of its allowed units or whose
// `category` is not one of its food groups. So anything we write MUST be mapped
// into that exact schema or it disappears. Keep these two lists in sync with
// FridgeView.tsx if the fridge team changes them.
const FRIDGE_KEY = 'nutriprep:fridge:v1'

// The only units FridgeView will accept (others are discarded on its load).
export type FridgeUnit =
  | 'each'
  | 'oz'
  | 'lb'
  | 'cup'
  | 'gal'
  | 'g'
  | 'tsp'
  | 'tbsp'
const FRIDGE_UNITS = new Set<FridgeUnit>([
  'each',
  'oz',
  'lb',
  'cup',
  'gal',
  'g',
  'tsp',
  'tbsp',
])

// The only food groups FridgeView will accept. Note it uses "Grain" (singular)
// where the grocery side uses "Grains".
export type FridgeCategory =
  | 'Produce'
  | 'Dairy'
  | 'Protein'
  | 'Grain'
  | 'Pantry'
  | 'Other'
const FRIDGE_CATEGORIES = new Set<FridgeCategory>([
  'Produce',
  'Dairy',
  'Protein',
  'Grain',
  'Pantry',
  'Other',
])

export interface FridgeItem {
  id: number
  name: string
  quantity: number
  unit: FridgeUnit
  category: FridgeCategory
}

interface StoredFridgeState {
  items: FridgeItem[]
  selectedIds: number[]
  groceryItemCount: number
}

function round(n: number): number {
  return Math.round(n * 100) / 100
}

// Map an arbitrary grocery unit/amount onto a unit the fridge accepts.
// - Units the fridge already accepts pass through unchanged.
// - Otherwise convert within the same measurement family to a representative
//   accepted unit (volume -> cup, weight -> g, count -> each).
// - Anything we can't convert (unknown units like "can", "bulb") falls back to
//   "each" so the item is still recorded rather than dropped.
export function toFridgeUnit(
  quantity: number,
  unit: string,
): { quantity: number; unit: FridgeUnit } {
  const u = normalizeUnit(unit)

  if (FRIDGE_UNITS.has(u as FridgeUnit)) {
    return { quantity: round(quantity), unit: u as FridgeUnit }
  }

  // Try converting into an accepted unit of the same family.
  const volume = convert(quantity, u, 'cup')
  if (volume !== null) return { quantity: round(volume), unit: 'cup' }

  const weight = convert(quantity, u, 'g')
  if (weight !== null) return { quantity: round(weight), unit: 'g' }

  const count = convert(quantity, u, 'each')
  if (count !== null) return { quantity: round(count), unit: 'each' }

  // Unknown unit (e.g. "can", "bulb", "pinch") -> treat as a countable item.
  return { quantity: round(quantity), unit: 'each' }
}

// Map a grocery category onto a fridge food group ("Grains" -> "Grain").
export function toFridgeCategory(name: string): FridgeCategory {
  const category = categoryOf(name)
  if (category === 'Grains') return 'Grain'
  return FRIDGE_CATEGORIES.has(category as FridgeCategory)
    ? (category as FridgeCategory)
    : 'Other'
}

function capitalize(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return trimmed
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

// Read the fridge's stored state, defaulting every field so we never clobber
// selectedIds / groceryItemCount that the fridge screen also persists.
function readStoredState(): StoredFridgeState {
  try {
    const raw = localStorage.getItem(FRIDGE_KEY)
    if (!raw) return { items: [], selectedIds: [], groceryItemCount: 0 }
    const parsed = JSON.parse(raw) as Partial<StoredFridgeState>
    return {
      items: Array.isArray(parsed.items) ? (parsed.items as FridgeItem[]) : [],
      selectedIds: Array.isArray(parsed.selectedIds) ? parsed.selectedIds : [],
      groceryItemCount:
        typeof parsed.groceryItemCount === 'number'
          ? parsed.groceryItemCount
          : 0,
    }
  } catch {
    return { items: [], selectedIds: [], groceryItemCount: 0 }
  }
}

// Pure core (testable without localStorage): merge collected grocery items into
// an existing fridge item list. Combines with an existing fridge item when the
// name AND mapped unit match; otherwise appends with a fresh numeric id.
export function mergeIntoFridge(
  existing: FridgeItem[],
  collected: GroceryItem[],
): FridgeItem[] {
  const items = existing.map((item) => ({ ...item }))
  let nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1

  for (const groceryItem of collected) {
    const { quantity, unit } = toFridgeUnit(
      groceryItem.quantity,
      groceryItem.unit,
    )
    if (!(quantity > 0)) continue // fridge rejects non-positive quantities

    const match = items.find(
      (item) =>
        normalizeName(item.name) === normalizeName(groceryItem.name) &&
        item.unit === unit,
    )
    if (match) {
      match.quantity = round(match.quantity + quantity)
    } else {
      items.push({
        id: nextId++,
        name: capitalize(groceryItem.name),
        quantity,
        unit,
        category: toFridgeCategory(groceryItem.name),
      })
    }
  }

  return items
}

// Stock the fridge with the given collected items and persist, preserving the
// fridge screen's other saved fields. Returns the number of items written.
//
// NOTE: FridgeView reads storage once on mount and does not listen for external
// changes, so an already-open fridge tab won't reflect this until it remounts
// (navigating to the fridge route remounts it, so it shows up then). A shared
// `storage` event listener on the fridge side would make this live — that's a
// coordination item for the fridge team, not a change to make unilaterally.
export function addToFridge(collected: GroceryItem[]): number {
  if (collected.length === 0) return 0
  try {
    const state = readStoredState()
    const items = mergeIntoFridge(state.items, collected)
    localStorage.setItem(
      FRIDGE_KEY,
      JSON.stringify({
        items,
        selectedIds: state.selectedIds,
        groceryItemCount: state.groceryItemCount,
      }),
    )
    return collected.length
  } catch {
    return 0
  }
}
