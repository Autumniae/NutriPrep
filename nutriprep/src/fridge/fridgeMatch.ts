export type Fridge = string[];

const normalize = (s: string): string => s.trim().toLowerCase();

export function addItem(fridge: Fridge, item: string): Fridge {
  const cleaned = item.trim();
  if (cleaned === "") return fridge;
  if (hasItem(fridge, cleaned)) return fridge;
  return [...fridge, cleaned];
}

export function removeItem(fridge: Fridge, item: string): Fridge {
  const key = normalize(item);
  return fridge.filter((f) => normalize(f) !== key);
}

export function hasItem(fridge: Fridge, item: string): boolean {
  const key = normalize(item);
  return fridge.some((f) => normalize(f) === key);
}

export interface Ingredient {
  name: string;
}

export interface Recipe {
  id: string;
  title: string;
  ingredients: Ingredient[];
}

export interface RecipeMatch {
  recipe: Recipe;
  have: string[];
  missing: string[];
  matchRatio: number; 
}


export function matchRecipes(fridgeItems: string[], recipes: Recipe[]): RecipeMatch[] {
  const fridge = new Set(fridgeItems.map(normalize));

  return recipes
    .map((recipe): RecipeMatch => {
      const names = recipe.ingredients.map((i) => normalize(i.name));
      const have = names.filter((n) => fridge.has(n));
      const missing = names.filter((n) => !fridge.has(n));
      const matchRatio = names.length === 0 ? 0 : have.length / names.length;
      return { recipe, have, missing, matchRatio };
    })
    .sort(
      (a, b) =>
        b.matchRatio - a.matchRatio ||
        a.missing.length - b.missing.length ||
        a.recipe.title.localeCompare(b.recipe.title)
    );
}

export function getMissingIngredients(fridgeItems: string[], recipe: Recipe): Ingredient[] {
  const fridge = new Set(fridgeItems.map(normalize));
  const seen = new Set<string>();

  return recipe.ingredients.filter((ing) => {
    const key = normalize(ing.name);
    if (fridge.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}