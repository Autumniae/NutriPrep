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
