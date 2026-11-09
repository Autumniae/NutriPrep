import type { DietaryTag, Recipe } from '../types'
import { RECIPES } from '../calendar_view/recipes'
import { RECIPE_INGREDIENTS } from './recipeIngredients'

// The grocery feature's recipe catalog, built from the SHARED recipe list
// (calendar_view/recipes.ts) so the grocery screen uses the same recipes as
// the rest of the app. Ingredients come from our bridge file until they're
// added to the shared dataset. See recipeIngredients.ts.
export const recipeCatalog: Recipe[] = RECIPES.map((recipe) => ({
  id: recipe.id,
  name: recipe.name,
  // The shared "snack" tag is a meal type, not a diet; keep only diet tags here.
  dietaryTags: recipe.tags.filter((tag) => tag !== 'snack') as DietaryTag[],
  ingredients: RECIPE_INGREDIENTS[recipe.id] ?? [],
}))
