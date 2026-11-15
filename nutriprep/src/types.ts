// Shared data model for NutriPrep.
//
// NOTE: These are a FIRST PROPOSAL for the interfaces that the UI, logic, and
// data layers all depend on. Per the team workflow, changes that affect
// multiple components should be discussed before merging.

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type DietaryTag =
  | 'vegetarian'
  | 'vegan'
  | 'gluten-free'
  | 'dairy-free'
  | 'nut-free'

export interface Ingredient {
  name: string
  quantity: number
  // Standardized unit, e.g. 'cup', 'tbsp', 'g'. Empty string for countable,
  // unitless items such as "1 onion" or "3 eggs".
  unit: string
  // Optional name of the recipe this ingredient came from (for the "needed for"
  // column on the grocery list).
  source?: string
}

export interface Recipe {
  id: string
  name: string
  dietaryTags: DietaryTag[]
  ingredients: Ingredient[]
  // Optional: the shared recipe dataset doesn't currently provide these.
  mealType?: MealType
  instructions?: string
}

// A single line on the generated grocery list (one combined ingredient).
export interface GroceryItem {
  name: string
  quantity: number
  unit: string
  // Recipes that need this ingredient (deduped), if known.
  recipes?: string[]
}
