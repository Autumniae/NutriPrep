import { useMemo, useState } from 'react'
import { GroceryList } from '../components/GroceryList'
import { buildGroceryList } from '../logic/groceryList'
import { toShoppingItems } from '../logic/shopping'
import { recipeCatalog } from '../data/catalog'
import type { Recipe } from '../types'

// Recipe ids (from the shared recipe list) the week plan starts seeded with.
const INITIAL_SERVINGS: Record<string, number> = {
  '2': 1, // Veggie omelette
  '10': 1, // Overnight oats with berries
}

// The "/grocery" route: owns the grocery-list state and renders the screen.
export default function GroceryPage() {
  const [servings, setServings] = useState<Record<string, number>>(
    INITIAL_SERVINGS,
  )

  const plannedRecipes = useMemo(
    () => recipeCatalog.filter((recipe) => (servings[recipe.id] ?? 0) > 0),
    [servings],
  )

  // Expand each planned recipe once per serving, then combine. Adding a second
  // serving of a recipe simply contributes its ingredients again.
  const expandedPlan = useMemo(() => {
    const out: Recipe[] = []
    for (const recipe of recipeCatalog) {
      const count = servings[recipe.id] ?? 0
      for (let i = 0; i < count; i++) out.push(recipe)
    }
    return out
  }, [servings])

  // The grocery list is always derived from the planned servings, then
  // annotated with how many store packages to buy for each ingredient.
  const items = useMemo(
    () => toShoppingItems(buildGroceryList(expandedPlan)),
    [expandedPlan],
  )

  const addServing = (id: string) =>
    setServings((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }))

  // Decrement one serving; drop the recipe from the plan when it hits zero.
  const decrementServing = (id: string) =>
    setServings((prev) => {
      const next = { ...prev }
      const count = (prev[id] ?? 0) - 1
      if (count <= 0) delete next[id]
      else next[id] = count
      return next
    })

  return (
    <GroceryList
      items={items}
      recipes={recipeCatalog}
      plannedRecipes={plannedRecipes}
      servings={servings}
      onAddServing={addServing}
      onDecrementServing={decrementServing}
    />
  )
}
