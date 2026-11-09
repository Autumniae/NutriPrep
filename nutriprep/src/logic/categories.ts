import { normalizeName } from './groceryList'
import type { ShoppingItem } from './shopping'
import {
  CATEGORY_ORDER,
  INGREDIENT_CATEGORY,
  type Category,
} from '../data/ingredientCategories'

export function categoryOf(name: string): Category {
  return INGREDIENT_CATEGORY[normalizeName(name)] ?? 'Other'
}

export interface CategoryGroup {
  category: Category
  items: ShoppingItem[]
}

// Group grocery items by store category, in CATEGORY_ORDER, skipping empty
// categories. Items within a category keep their incoming (alphabetical) order.
export function groupByCategory(items: ShoppingItem[]): CategoryGroup[] {
  const byCategory = new Map<Category, ShoppingItem[]>()
  for (const item of items) {
    const category = categoryOf(item.name)
    const group = byCategory.get(category) ?? []
    group.push(item)
    byCategory.set(category, group)
  }
  return CATEGORY_ORDER.filter((category) => byCategory.has(category)).map(
    (category) => ({ category, items: byCategory.get(category)! }),
  )
}
