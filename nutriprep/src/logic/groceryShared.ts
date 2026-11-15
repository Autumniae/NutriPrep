import type { Ingredient } from '../types'
import { loadJSON, saveJSON } from './storage'

// A shared localStorage "inbox" of ingredients added to the grocery list from
// other screens (e.g. the Recipe Finder's "Add to grocery list" button). The
// Grocery List page reads this and folds the items into the list.
const ADDED_KEY = 'nutriprep.grocery.added'

export function loadAddedIngredients(): Ingredient[] {
  const items = loadJSON<Ingredient[]>(ADDED_KEY, [])
  return Array.isArray(items) ? items : []
}

export function appendAddedIngredients(items: Ingredient[]): void {
  if (items.length === 0) return
  saveJSON(ADDED_KEY, [...loadAddedIngredients(), ...items])
}

export function clearAddedIngredients(): void {
  saveJSON(ADDED_KEY, [])
}
