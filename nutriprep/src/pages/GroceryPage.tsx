import { useMemo, useState } from 'react'
import { GroceryList } from '../components/GroceryList'
import { buildGroceryList } from '../logic/groceryList'
import { toShoppingItems } from '../logic/shopping'
import { loadAddedIngredients, clearAddedIngredients } from '../logic/groceryShared'
import type { Recipe } from '../types'

// The "/grocery" route. Its list is built entirely from ingredients added via
// the Recipe Finder's "Add to grocery list" button (loaded from shared
// localStorage). The Week Plan will later sync with Mia's calendar.
export default function GroceryPage() {
  const [added, setAdded] = useState(() => loadAddedIngredients())

  const items = useMemo(() => {
    if (added.length === 0) return []
    const addedRecipe: Recipe = {
      id: '__added__',
      name: 'Added items',
      dietaryTags: [],
      ingredients: added,
    }
    return toShoppingItems(buildGroceryList([addedRecipe]))
  }, [added])

  const clearList = () => {
    clearAddedIngredients()
    setAdded([])
  }

  return <GroceryList items={items} onClearList={clearList} />
}
