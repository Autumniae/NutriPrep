import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GroceryList } from '../components/GroceryList'
import { buildGroceryList } from '../logic/groceryList'
import { toShoppingItems } from '../logic/shopping'
import { recipeCatalog } from '../data/sampleMealPlan'
import type { Recipe } from '../types'

// Servings per recipe id the week plan starts with. Eventually the plan comes
// from the shared meal-plan state (the calendar); this is a dev seed.
const INITIAL_SERVINGS: Record<string, number> = {
  'scrambled-eggs': 1,
  'veggie-fried-rice': 1,
}

// The "/grocery" route: owns the grocery-list state and renders the screen.
export default function GroceryPage() {
  const navigate = useNavigate()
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

  const removeRecipe = (id: string) =>
    setServings((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })

  return (
    <GroceryList
      items={items}
      recipes={recipeCatalog}
      plannedRecipes={plannedRecipes}
      servings={servings}
      onAddServing={addServing}
      onRemoveRecipe={removeRecipe}
      onHome={() => navigate('/')}
    />
  )
}
