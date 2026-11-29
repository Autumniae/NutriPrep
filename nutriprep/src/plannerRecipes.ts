// plannerRecipes.ts
export const PLANNER_STORAGE_KEY = "plannerRecipes";

export interface PlannerRecipe {
    id: string;          // idMeal, e.g. "52772" or "custom-..."
    name: string;        // strMeal
    tags: string[];      // category, area, ingredients (what the calendar searches)
    source: "favorite" | "custom";
}

// Minimal shape needed from the Recipe Finder's Recipe type
type RecipeLike = Record<string, string>;

function toPlannerRecipe(r: RecipeLike, source: PlannerRecipe["source"]): PlannerRecipe {
    const tags: string[] = [r.strCategory, r.strArea];
    for (let i = 1; i <= 20; i++) tags.push(r[`strIngredient${i}`]);
    return {
        id: r.idMeal,
        name: r.strMeal,
        tags: tags.filter((t) => t && t.trim()),
        source,
    };
}

// Combines favorites + own recipes into one list with no duplicates.
// (A custom recipe can be in both, so a Map keyed by id keeps just one.)
export function buildPlannerRecipes(
    favorites: RecipeLike[],
    customRecipes: RecipeLike[]
): PlannerRecipe[] {
    const map = new Map<string, PlannerRecipe>();
    for (const r of customRecipes) map.set(r.idMeal, toPlannerRecipe(r, "custom"));
    for (const r of favorites) {
        if (!map.has(r.idMeal)) map.set(r.idMeal, toPlannerRecipe(r, "favorite"));
    }
    return Array.from(map.values());
}

export function savePlannerRecipes(list: PlannerRecipe[]) {
    try {
        localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(list));
    } catch {
        /* storage full or blocked: ignore */
    }
}

export function loadPlannerRecipes(): PlannerRecipe[] {
    try {
        const saved = localStorage.getItem(PLANNER_STORAGE_KEY);
        if (!saved) return [];
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (r): r is PlannerRecipe =>
                r &&
                typeof r.id === "string" &&
                typeof r.name === "string" &&
                Array.isArray(r.tags)
        );
    } catch {
        return [];
    }
}