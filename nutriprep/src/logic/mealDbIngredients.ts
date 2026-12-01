/**
 * The small set of inventory labels that may be translated for TheMealDB
 * ingredient discovery. These aliases intentionally do not change strict
 * inventory matching elsewhere in the application.
 */
export const MEAL_DB_INGREDIENT_ALIASES = {
  avocados: "avocado",
  "baby spinach": "spinach",
  potato: "potatoes",
} as const;

export type MealDbIngredientAlias = keyof typeof MEAL_DB_INGREDIENT_ALIASES;
export type MealDbIngredientMatchSource = "exact" | "alias";

/** A resolved ingredient that is safe to use with TheMealDB's filter API. */
export interface MealDbIngredientMatch {
  /** The original spelling supplied by TheMealDB's canonical vocabulary. */
  canonicalIngredient: string;
  /** The canonical ingredient normalized for TheMealDB query parameters. */
  query: string;
  /** Whether the input matched the vocabulary directly or through an alias. */
  source: MealDbIngredientMatchSource;
}

/**
 * Produces the comparison key shared by fridge labels and TheMealDB labels.
 * Separators are treated as spaces so API values such as `baby_spinach` match
 * their space-separated inventory equivalent. This deliberately does not
 * singularize or perform fuzzy matching.
 */
export function normalizeMealDbIngredient(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, " ");
}

/**
 * Resolves an inventory label against a caller-supplied TheMealDB vocabulary.
 * A direct canonical match always wins over an alias. Aliases resolve only
 * when their canonical target is present in that vocabulary.
 */
export function resolveMealDbIngredient(
  inventoryLabel: string,
  canonicalVocabulary: readonly string[],
): MealDbIngredientMatch | null {
  const normalizedLabel = normalizeMealDbIngredient(inventoryLabel);
  if (!normalizedLabel) return null;

  const canonicalByKey = new Map<string, string>();
  for (const canonicalIngredient of canonicalVocabulary) {
    const key = normalizeMealDbIngredient(canonicalIngredient);
    if (key && !canonicalByKey.has(key)) {
      canonicalByKey.set(key, canonicalIngredient);
    }
  }

  const exactCanonicalIngredient = canonicalByKey.get(normalizedLabel);
  if (exactCanonicalIngredient) {
    return createMealDbIngredientMatch(exactCanonicalIngredient, "exact");
  }

  const aliasTarget = MEAL_DB_INGREDIENT_ALIASES[
    normalizedLabel as MealDbIngredientAlias
  ];
  if (!aliasTarget) return null;

  const aliasCanonicalIngredient = canonicalByKey.get(aliasTarget);
  return aliasCanonicalIngredient
    ? createMealDbIngredientMatch(aliasCanonicalIngredient, "alias")
    : null;
}

function createMealDbIngredientMatch(
  canonicalIngredient: string,
  source: MealDbIngredientMatchSource,
): MealDbIngredientMatch {
  return {
    canonicalIngredient,
    query: normalizeMealDbIngredient(canonicalIngredient).replace(/ /g, "_"),
    source,
  };
}
