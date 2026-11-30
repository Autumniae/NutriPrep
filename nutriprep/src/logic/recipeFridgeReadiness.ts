import { planAgainstFridge, type FridgeItem, type GroceryPlanLine } from './fridge'
import { parseRecipeIngredients } from './parseMeasure'

/** A Recipe Finder recipe represented by its numbered ingredient and measure fields. */
export type RecipeFinderIngredientFields = Record<string, string | undefined>

/**
 * A UI-ready view of whether the readable ingredients for a recipe are in the
 * fridge. `plan` retains every per-ingredient status and quantity for callers
 * that need to show the ingredients still required.
 */
export interface RecipeFridgeReadiness {
  plan: GroceryPlanLine[]
  totalIngredientCount: number
  haveEnoughCount: number
  /** Ingredient lines that cannot currently be treated as fully available. */
  missingOrToBuyCount: number
  /**
   * Insufficient lines that have a matching fridge item: either the quantity
   * is short (`buy` with `owned`) or its unit cannot be compared (`have-some`).
   */
  partialOrUncertainCount: number
  /** The fraction of readable ingredient lines with a `have-enough` status. */
  readyRatio: number
  /** True only when at least one ingredient is readable and all are sufficient. */
  isReadyToCook: boolean
}

/** A full Recipe Finder result that can be matched and ranked against the fridge. */
export interface RecipeSearchMatchRecipe extends RecipeFinderIngredientFields {
  idMeal: string
  strMeal: string
}

export interface RecipeSearchMatchResult<T extends RecipeSearchMatchRecipe> {
  recipes: T[]
  readinessById: Record<string, RecipeFridgeReadiness>
}

/**
 * Parses Recipe Finder's numbered fields and compares the resulting
 * ingredients against an already-read fridge inventory.
 */
export function getRecipeFridgeReadiness(
  recipe: RecipeFinderIngredientFields,
  fridge: FridgeItem[],
): RecipeFridgeReadiness {
  const plan = planAgainstFridge(parseRecipeIngredients(recipe), fridge)
  const totalIngredientCount = plan.length
  const haveEnoughCount = plan.filter((line) => line.status === 'have-enough').length
  const missingOrToBuyCount = totalIngredientCount - haveEnoughCount
  const partialOrUncertainCount = plan.filter(
    (line) => line.status !== 'have-enough' && line.owned !== undefined,
  ).length
  const readyRatio = totalIngredientCount === 0 ? 0 : haveEnoughCount / totalIngredientCount

  return {
    plan,
    totalIngredientCount,
    haveEnoughCount,
    missingOrToBuyCount,
    partialOrUncertainCount,
    readyRatio,
    isReadyToCook: totalIngredientCount > 0 && haveEnoughCount === totalIngredientCount,
  }
}

/**
 * Scores complete Recipe Finder search results against the current fridge and
 * returns a new list ordered by immediate cookability, then ingredient match.
 */
export function evaluateRecipeSearchMatches<T extends RecipeSearchMatchRecipe>(
  recipes: readonly T[],
  fridge: FridgeItem[],
): RecipeSearchMatchResult<T> {
  const readinessById: Record<string, RecipeFridgeReadiness> = {}

  for (const recipe of recipes) {
    readinessById[recipe.idMeal] = getRecipeFridgeReadiness(recipe, fridge)
  }

  return {
    recipes: [...recipes].sort((left, right) => {
      const leftReadiness = readinessById[left.idMeal]
      const rightReadiness = readinessById[right.idMeal]

      return (
        Number(rightReadiness.isReadyToCook) -
          Number(leftReadiness.isReadyToCook) ||
        rightReadiness.readyRatio - leftReadiness.readyRatio ||
        leftReadiness.missingOrToBuyCount - rightReadiness.missingOrToBuyCount ||
        left.strMeal.localeCompare(right.strMeal) ||
        left.idMeal.localeCompare(right.idMeal)
      )
    }),
    readinessById,
  }
}
