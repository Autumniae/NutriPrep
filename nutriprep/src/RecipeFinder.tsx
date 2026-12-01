import { useEffect, useRef, useState } from "react";
import "./RecipeFinder.css";
import { AddToGroceryButton } from "./components/AddToGroceryButton";
import { AddToCalendarButton } from "./components/AddToCalendarButton";

// Fridge
import { readFridge } from "./logic/fridge";
import type { FridgeItem } from "./logic/fridge";

// Categories
import { CATEGORY_ORDER } from "./data/ingredientCategories";
import type { Category } from "./data/ingredientCategories";

// MealDB ingredients
import {
  normalizeMealDbIngredient,
  resolveMealDbIngredient,
} from "./logic/mealDbIngredients";

// Fridge recipe candidates
import {
  aggregateFridgeRecipeCandidates,
  pageFridgeRecipeCandidates,
} from "./logic/fridgeRecipeCandidates";

import type {
  MealDbMealSummary,
  MealDbFilterResultGroup,
  FridgeRecipeCandidate,
} from "./logic/fridgeRecipeCandidates";

// Fridge matching
import {
  getRecipeFridgeReadiness,
  evaluateRecipeSearchMatches,
} from "./logic/recipeFridgeReadiness";

import type { RecipeFridgeReadiness } from "./logic/recipeFridgeReadiness";


// =====================================================
// API ENDPOINTS
// These are fixed. User input cannot change the API host.
// =====================================================

const SEARCH_API_URL =
  "https://www.themealdb.com/api/json/v1/1/search.php?s=";

const RANDOM_API_URL =
  "https://www.themealdb.com/api/json/v1/1/random.php";

const LOOKUP_API_URL =
  "https://www.themealdb.com/api/json/v1/1/lookup.php?i=";

const INGREDIENT_LIST_API_URL =
  "https://www.themealdb.com/api/json/v1/1/list.php?i=list";

const INGREDIENT_FILTER_API_URL =
  "https://www.themealdb.com/api/json/v1/1/filter.php?i=";

const MEAL_CATEGORIES_API_URL =
  "https://www.themealdb.com/api/json/v1/1/categories.php";

const CATEGORY_FILTER_API_URL =
  "https://www.themealdb.com/api/json/v1/1/filter.php?c=";

// =====================================================
// SECURITY LIMITS
// =====================================================

const MAX_NAME_LENGTH = 100;
const MAX_CATEGORY_LENGTH = 50;
const MAX_INGREDIENT_LENGTH = 100;
const MAX_MEASURE_LENGTH = 50;
const MAX_INSTRUCTIONS_LENGTH = 5000;
const MAX_INGREDIENTS = 30;
const MAX_CUSTOM_RECIPES = 100;
const MAX_FAVORITES = 100;
const MAX_SEARCH_LENGTH = 100;
const MAX_API_RESPONSE_SIZE = 2_000_000;
const API_TIMEOUT = 10000;
const MAX_FILTER_RESULTS = 500;
const MAX_INGREDIENT_VOCABULARY = 1000;
const FRIDGE_SEARCH_SELECTION_LIMIT = 3;
const MEAL_CATEGORY_SELECTION_LIMIT = 3;
const FRIDGE_RECIPE_PAGE_SIZE = 24;
const FRIDGE_DETAIL_LOOKUP_CONCURRENCY = 4;
const MAX_MEAL_CATEGORIES = 100;

const CUSTOM_STORAGE_KEY = "customRecipes";
const FAVORITES_STORAGE_KEY = "favoriteRecipes";
const MEAL_DB_INGREDIENT_VOCABULARY_CACHE_KEY =
  "nutriprep:mealdb:ingredients:v1";
const MEAL_DB_CATEGORIES_CACHE_KEY = "nutriprep:mealdb:categories:v1";

// =====================================================
// TYPES
// =====================================================

interface Recipe {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory: string;
  strArea: string;
  strInstructions: string;
  strYoutube: string;
  strSource: string;
  [key: string]: string;
}

interface Ingredient {
  name: string;
  measure: string;
}

interface FridgeSearchIngredient {
  key: string;
  name: string;
  category: Category;
}

const emptyRecipe = {
  strMeal: "",
  strMealThumb: "",
  strCategory: "",
  strArea: "",
  strInstructions: "",
  strYoutube: "",
  strSource: "",
};

// =====================================================
// GENERAL VALIDATION FUNCTIONS
// =====================================================

function cleanText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function isValidText(
  value: unknown,
  maxLength: number,
  required = false
): value is string {
  if (typeof value !== "string") return false;

  if (value.length > maxLength) return false;

  if (required && !cleanText(value)) return false;

  return true;
}

// =====================================================
// URL VALIDATION
// =====================================================

function isSafeUrl(value: string): boolean {
  if (!value.trim()) return true;

  try {
    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

// =====================================================
// RECIPE VALIDATION
// Used for BOTH API responses and saved recipes.
// =====================================================

function normalizeRecipe(
  data: unknown,
  allowApiRecipe = true
): Recipe | null {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    return null;
  }

  const raw = data as Record<string, unknown>;

  if (
    typeof raw.idMeal !== "string" ||
    typeof raw.strMeal !== "string"
  ) {
    return null;
  }

  const id = raw.idMeal;

  const isCustom = id.startsWith("custom-");
  const isApi = /^\d{1,20}$/.test(id);

  if (isCustom) {
    if (!/^custom-[a-zA-Z0-9-]{1,100}$/.test(id)) {
      return null;
    }
  } else if (!allowApiRecipe || !isApi) {
    return null;
  }

  if (!isValidText(raw.strMeal, MAX_NAME_LENGTH, true)) {
    return null;
  }

  const fields = [
    ["strMealThumb", 2048],
    ["strCategory", MAX_CATEGORY_LENGTH],
    ["strArea", MAX_CATEGORY_LENGTH],
    ["strInstructions", MAX_INSTRUCTIONS_LENGTH],
    ["strYoutube", 2048],
    ["strSource", 2048],
  ] as const;

  const recipe: Recipe = {
    idMeal: id,
    strMeal: cleanText(raw.strMeal),
    strMealThumb: "",
    strCategory: "",
    strArea: "",
    strInstructions: "",
    strYoutube: "",
    strSource: "",
  };

  for (const [field, maxLength] of fields) {
    const value = raw[field];

    if (
      value !== undefined &&
      value !== null &&
      !isValidText(value, maxLength)
    ) {
      return null;
    }

    recipe[field] =
      typeof value === "string" ? cleanText(value) : "";
  }

  // Validate URLs before allowing them to be displayed.
  if (
    !isSafeUrl(recipe.strMealThumb) ||
    !isSafeUrl(recipe.strYoutube) ||
    !isSafeUrl(recipe.strSource)
  ) {
    return null;
  }

  // Validate ingredient fields.
  for (let i = 1; i <= 20; i++) {
    const ingredient = raw[`strIngredient${i}`];
    const measure = raw[`strMeasure${i}`];

    if (
      ingredient !== undefined &&
      ingredient !== null &&
      !isValidText(ingredient, MAX_INGREDIENT_LENGTH)
    ) {
      return null;
    }

    if (
      measure !== undefined &&
      measure !== null &&
      !isValidText(measure, MAX_MEASURE_LENGTH)
    ) {
      return null;
    }

    recipe[`strIngredient${i}`] =
      typeof ingredient === "string"
        ? cleanText(ingredient)
        : "";

    recipe[`strMeasure${i}`] =
      typeof measure === "string"
        ? cleanText(measure)
        : "";
  }

  return recipe;
}

// =====================================================
// API RESPONSE VALIDATION
// =====================================================

function extractApiRecipes(data: unknown): Recipe[] {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid API response.");
  }

  const response = data as Record<string, unknown>;

  // TheMealDB returns null when no meals are found.
  if (response.meals === null) {
    return [];
  }

  if (!Array.isArray(response.meals)) {
    throw new Error("Unexpected API response format.");
  }

  if (response.meals.length > 100) {
    throw new Error("API returned too many recipes.");
  }

  // Invalid recipes are discarded instead of displayed.
  return response.meals
    .map((meal) => normalizeRecipe(meal))
    .filter((meal): meal is Recipe => meal !== null);
}

function extractMealDbIngredientVocabulary(data: unknown): string[] {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid ingredient vocabulary response.");
  }

  const response = data as Record<string, unknown>;

  if (response.meals === null) return [];

  if (!Array.isArray(response.meals)) {
    throw new Error("Unexpected ingredient vocabulary format.");
  }

  if (response.meals.length > MAX_INGREDIENT_VOCABULARY) {
    throw new Error("Ingredient vocabulary is too large.");
  }

  const vocabulary = new Map<string, string>();

  for (const entry of response.meals) {
    if (
      typeof entry !== "object" ||
      entry === null ||
      Array.isArray(entry)
    ) {
      continue;
    }

    const value = (entry as Record<string, unknown>).strIngredient;
    if (!isValidText(value, MAX_INGREDIENT_LENGTH, true)) {
      continue;
    }

    const ingredient = cleanText(value);
    const key = normalizeMealDbIngredient(ingredient);
    if (key && !vocabulary.has(key)) {
      vocabulary.set(key, ingredient);
    }
  }

  return Array.from(vocabulary.values());
}

function extractMealDbCategories(data: unknown): string[] {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid meal category response.");
  }

  const response = data as Record<string, unknown>;
  if (!Array.isArray(response.categories)) {
    throw new Error("Unexpected meal category format.");
  }

  if (response.categories.length > MAX_MEAL_CATEGORIES) {
    throw new Error("Meal category list is too large.");
  }

  const categories = new Map<string, string>();

  for (const entry of response.categories) {
    if (
      typeof entry !== "object" ||
      entry === null ||
      Array.isArray(entry)
    ) {
      continue;
    }

    const value = (entry as Record<string, unknown>).strCategory;
    if (!isValidText(value, MAX_CATEGORY_LENGTH, true)) continue;

    const category = cleanText(value);
    const key = category.toLowerCase();
    if (!categories.has(key)) {
      categories.set(key, category);
    }
  }

  return Array.from(categories.values()).sort((left, right) =>
    left.localeCompare(right, undefined, { sensitivity: "base" })
  );
}

function extractMealDbFilterSummaries(data: unknown): MealDbMealSummary[] {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid ingredient filter response.");
  }

  const response = data as Record<string, unknown>;

  if (response.meals === null) return [];

  if (!Array.isArray(response.meals)) {
    throw new Error("Unexpected ingredient filter format.");
  }

  if (response.meals.length > MAX_FILTER_RESULTS) {
    throw new Error("Ingredient filter returned too many recipes.");
  }

  return response.meals.flatMap((meal): MealDbMealSummary[] => {
    if (
      typeof meal !== "object" ||
      meal === null ||
      Array.isArray(meal)
    ) {
      return [];
    }

    const raw = meal as Record<string, unknown>;
    if (
      typeof raw.idMeal !== "string" ||
      !/^\d{1,20}$/.test(raw.idMeal) ||
      !isValidText(raw.strMeal, MAX_NAME_LENGTH, true)
    ) {
      return [];
    }

    const thumbnail = raw.strMealThumb;
    if (
      thumbnail !== undefined &&
      thumbnail !== null &&
      !isValidText(thumbnail, 2048)
    ) {
      return [];
    }

    const strMealThumb =
      typeof thumbnail === "string" ? cleanText(thumbnail) : "";

    if (!isSafeUrl(strMealThumb)) return [];

    return [
      {
        idMeal: raw.idMeal,
        strMeal: cleanText(raw.strMeal),
        strMealThumb,
      },
    ];
  });
}

function loadCachedMealDbIngredientVocabulary(): string[] | null {
  if (typeof window === "undefined") return null;

  try {
    const cached = window.sessionStorage.getItem(
      MEAL_DB_INGREDIENT_VOCABULARY_CACHE_KEY
    );
    if (!cached || cached.length > MAX_API_RESPONSE_SIZE) return null;

    const parsed: unknown = JSON.parse(cached);
    if (!Array.isArray(parsed) || parsed.length > MAX_INGREDIENT_VOCABULARY) {
      return null;
    }

    const vocabulary = parsed.filter(
      (value): value is string =>
        isValidText(value, MAX_INGREDIENT_LENGTH, true)
    );

    return vocabulary.length > 0 ? vocabulary : null;
  } catch {
    return null;
  }
}

function saveMealDbIngredientVocabulary(vocabulary: string[]): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      MEAL_DB_INGREDIENT_VOCABULARY_CACHE_KEY,
      JSON.stringify(vocabulary)
    );
  } catch {
    // A network fetch can still supply vocabulary for the current session.
  }
}

function loadCachedMealDbCategories(): string[] | null {
  if (typeof window === "undefined") return null;

  try {
    const cached = window.sessionStorage.getItem(MEAL_DB_CATEGORIES_CACHE_KEY);
    if (!cached || cached.length > MAX_API_RESPONSE_SIZE) return null;

    const parsed: unknown = JSON.parse(cached);
    if (!Array.isArray(parsed) || parsed.length > MAX_MEAL_CATEGORIES) {
      return null;
    }

    const categories = parsed
      .filter((value): value is string =>
        isValidText(value, MAX_CATEGORY_LENGTH, true)
      )
      .map(cleanText);

    return categories.length > 0 ? categories : null;
  } catch {
    return null;
  }
}

function saveMealDbCategories(categories: string[]): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      MEAL_DB_CATEGORIES_CACHE_KEY,
      JSON.stringify(categories)
    );
  } catch {
    // A network fetch can still supply categories for the current session.
  }
}

function getFridgeSearchIngredients(
  fridge: FridgeItem[]
): FridgeSearchIngredient[] {
  const ingredients = new Map<string, FridgeSearchIngredient>();

  for (const item of fridge) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) continue;

    const name = item.name.trim();
    const key = normalizeMealDbIngredient(name);
    if (name && key && !ingredients.has(key)) {
      ingredients.set(key, {
        key,
        name,
        category: item.category ?? "Other",
      });
    }
  }

  return Array.from(ingredients.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
}

function compareFridgeSearchRecipes(
  left: Recipe,
  right: Recipe,
  readinessById: Record<string, RecipeFridgeReadiness>,
  candidateById: Map<string, FridgeRecipeCandidate>
): number {
  const leftReadiness = readinessById[left.idMeal];
  const rightReadiness = readinessById[right.idMeal];
  const leftCandidate = candidateById.get(left.idMeal);
  const rightCandidate = candidateById.get(right.idMeal);

  return (
    Number(rightReadiness?.isReadyToCook) -
      Number(leftReadiness?.isReadyToCook) ||
    (rightReadiness?.readyRatio ?? 0) -
      (leftReadiness?.readyRatio ?? 0) ||
    (rightCandidate?.matchedFilterKeys.length ?? 0) -
      (leftCandidate?.matchedFilterKeys.length ?? 0) ||
    left.strMeal.localeCompare(right.strMeal) ||
    left.idMeal.localeCompare(right.idMeal)
  );
}

function formatIngredientQuantity(quantity: number, unit: string): string {
  const roundedQuantity = Number(quantity.toFixed(2));
  return unit ? `${roundedQuantity} ${unit}` : `${roundedQuantity}`;
}

async function mapWithConcurrency<T, Result>(
  values: readonly T[],
  concurrency: number,
  worker: (value: T) => Promise<Result>
): Promise<Result[]> {
  const results = new Array<Result>(values.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < values.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await worker(values[currentIndex]);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(Math.max(1, concurrency), values.length) },
      runWorker
    )
  );

  return results;
}

// =====================================================
// SAFE API FETCH
// =====================================================

async function safeApiFetch(url: string): Promise<unknown> {
  // Only allow HTTPS requests to TheMealDB.
  const parsedUrl = new URL(url);

  if (
    parsedUrl.protocol !== "https:" ||
    parsedUrl.hostname !== "www.themealdb.com" ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new Error("Untrusted API address.");
  }

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_TIMEOUT
  );

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "error",
      headers: {
        Accept: "application/json",
      },
    });

    // Do not accept a redirect to a different URL or host.
    const finalUrl = new URL(response.url);
    if (
      finalUrl.protocol !== "https:" ||
      finalUrl.hostname !== "www.themealdb.com"
    ) {
      throw new Error("API returned an untrusted URL.");
    }

    if (!response.ok) {
      throw new Error("API request failed.");
    }

    // The API should return JSON, not HTML or another content type.
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new Error("API returned an unexpected content type.");
    }

    const contentLengthHeader = response.headers.get("content-length");
    if (contentLengthHeader !== null) {
      const contentLength = Number(contentLengthHeader);

      if (
        !Number.isSafeInteger(contentLength) ||
        contentLength < 0 ||
        contentLength > MAX_API_RESPONSE_SIZE
      ) {
        throw new Error("API response is too large or invalid.");
      }
    }

    // Read the response in chunks so the size limit is enforced
    // while downloading, not only after the whole body is in memory.
    if (!response.body) {
      throw new Error("API returned an empty response.");
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        totalBytes += value.byteLength;

        if (totalBytes > MAX_API_RESPONSE_SIZE) {
          await reader.cancel();
          throw new Error("API response is too large.");
        }

        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const combined = new Uint8Array(totalBytes);
    let offset = 0;

    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const text = new TextDecoder("utf-8", { fatal: true }).decode(combined);

    let data: unknown;

    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("API returned invalid JSON.");
    }

    return data;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("API request timed out.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// =====================================================
// SAFE LOCAL STORAGE
// =====================================================

function loadStoredRecipes(
  storageKey: string,
  customOnly = false
): Recipe[] {
  try {
    const saved = localStorage.getItem(storageKey);

    if (!saved || saved.length > MAX_API_RESPONSE_SIZE) {
      return [];
    }

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .slice(0, MAX_CUSTOM_RECIPES)
      .map((item) => normalizeRecipe(item))
      .filter((recipe): recipe is Recipe => {
        if (!recipe) return false;

        if (customOnly) {
          return recipe.idMeal.startsWith("custom-");
        }

        return true;
      });
  } catch {
    return [];
  }
}

// =====================================================
// COMPONENT
// =====================================================

export default function RecipeFinder() {
  const [searchInput, setSearchInput] = useState("");

  const [recipes, setRecipes] = useState<Recipe[]>([]);

  const [selectedRecipe, setSelectedRecipe] =
    useState<Recipe | null>(null);

  const [customRecipes, setCustomRecipes] = useState<Recipe[]>(
    () => loadStoredRecipes(CUSTOM_STORAGE_KEY, true)
  );

  const [favorites, setFavorites] = useState<Recipe[]>(
    () => loadStoredRecipes(FAVORITES_STORAGE_KEY)
  );

  const [showFavorites, setShowFavorites] = useState(false);
  const [showMyRecipes, setShowMyRecipes] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newRecipe, setNewRecipe] = useState(emptyRecipe);

  const [ingredients, setIngredients] = useState<Ingredient[]>([
    { name: "", measure: "" },
  ]);

  const [message, setMessage] = useState(
    "Search for a recipe or get a random one!"
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);

  const [fridgeSearchIngredients, setFridgeSearchIngredients] = useState<
    FridgeSearchIngredient[]
  >(() => getFridgeSearchIngredients(readFridge()));
  const [selectedFridgeSearchKeys, setSelectedFridgeSearchKeys] = useState<
    string[]
  >([]);
  const [mealDbCategories, setMealDbCategories] = useState<string[]>(
    () => loadCachedMealDbCategories() ?? []
  );
  const [selectedMealDbCategories, setSelectedMealDbCategories] = useState<
    string[]
  >([]);
  const [isMealDbCategoriesLoading, setIsMealDbCategoriesLoading] =
    useState(false);
  const [mealDbCategoriesError, setMealDbCategoriesError] = useState("");
  const [fridgeSearchCandidates, setFridgeSearchCandidates] = useState<
    FridgeRecipeCandidate[]
  >([]);
  const [fridgeSearchNextOffset, setFridgeSearchNextOffset] = useState<
    number | null
  >(null);
  const [fridgeSearchProcessedCount, setFridgeSearchProcessedCount] =
    useState(0);
  const [fridgeReadinessById, setFridgeReadinessById] = useState<
    Record<string, RecipeFridgeReadiness>
  >({});
  const [isFridgeSearchActive, setIsFridgeSearchActive] = useState(false);
  const [isFridgeSearchLoading, setIsFridgeSearchLoading] = useState(false);
  const [isFridgeSearchLoadingMore, setIsFridgeSearchLoadingMore] =
    useState(false);
  const [fridgeSearchMessage, setFridgeSearchMessage] = useState("");
  const [isFridgeSearchError, setIsFridgeSearchError] = useState(false);
  const [isFridgeFiltersOpen, setIsFridgeFiltersOpen] = useState(false);

  const mealDbIngredientVocabularyRef = useRef<string[] | null>(
    loadCachedMealDbIngredientVocabulary()
  );
  const mealDbIngredientVocabularyRequestRef = useRef<Promise<string[]> | null>(
    null
  );
  const mealDbCategoriesRef = useRef<string[] | null>(
    loadCachedMealDbCategories()
  );
  const mealDbCategoriesRequestRef = useRef<Promise<string[]> | null>(null);
  const fridgeRecipeDetailCacheRef = useRef(new Map<string, Recipe>());
  const fridgeRecipeDetailRequestsRef = useRef(
    new Map<string, Promise<Recipe | null>>()
  );
  const fridgeSearchRunRef = useRef(0);

  // ===================================================
  // SAVE DATA SAFELY
  // ===================================================

  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOM_STORAGE_KEY,
        JSON.stringify(customRecipes)
      );
    } catch {
      showMessage(
        "Unable to save recipes. Browser storage may be full.",
        true
      );
    }
  }, [customRecipes]);

  useEffect(() => {
    try {
      localStorage.setItem(
        FAVORITES_STORAGE_KEY,
        JSON.stringify(favorites)
      );
    } catch {
      showMessage(
        "Unable to save favorites. Browser storage may be full.",
        true
      );
    }
  }, [favorites]);

  function showMessage(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  function clearFridgeSearchResults() {
    fridgeSearchRunRef.current += 1;
    setIsFridgeSearchActive(false);
    setIsFridgeSearchLoading(false);
    setIsFridgeSearchLoadingMore(false);
    setFridgeSearchCandidates([]);
    setFridgeSearchNextOffset(null);
    setFridgeSearchProcessedCount(0);
    setFridgeReadinessById({});
    setFridgeSearchMessage("");
    setIsFridgeSearchError(false);
  }

  function refreshFridgeSearchIngredients() {
    const nextIngredients = getFridgeSearchIngredients(readFridge());
    const validKeys = new Set(nextIngredients.map((ingredient) => ingredient.key));

    setFridgeSearchIngredients(nextIngredients);
    setSelectedFridgeSearchKeys((currentKeys) =>
      currentKeys.filter((key) => validKeys.has(key))
    );
    setFridgeSearchMessage("");
    setIsFridgeSearchError(false);
  }

  function toggleFridgeSearchIngredient(key: string) {
    setSelectedFridgeSearchKeys((currentKeys) => {
      if (currentKeys.includes(key)) {
        return currentKeys.filter((currentKey) => currentKey !== key);
      }

      if (currentKeys.length >= FRIDGE_SEARCH_SELECTION_LIMIT) {
        setFridgeSearchMessage(
          `Choose up to ${FRIDGE_SEARCH_SELECTION_LIMIT} ingredients to search.`
        );
        setIsFridgeSearchError(false);
        return currentKeys;
      }

      return [...currentKeys, key];
    });
  }

  function getMealDbCategories(): Promise<string[]> {
    if (mealDbCategoriesRef.current) {
      setMealDbCategories(mealDbCategoriesRef.current);
      return Promise.resolve(mealDbCategoriesRef.current);
    }

    if (mealDbCategoriesRequestRef.current) {
      return mealDbCategoriesRequestRef.current;
    }

    setIsMealDbCategoriesLoading(true);
    setMealDbCategoriesError("");

    const request = safeApiFetch(MEAL_CATEGORIES_API_URL)
      .then(extractMealDbCategories)
      .then((categories) => {
        if (categories.length === 0) {
          throw new Error("The recipe database returned no meal categories.");
        }

        mealDbCategoriesRef.current = categories;
        saveMealDbCategories(categories);
        setMealDbCategories(categories);
        setIsMealDbCategoriesLoading(false);
        return categories;
      });

    mealDbCategoriesRequestRef.current = request;
    request.then(
      () => {
        if (mealDbCategoriesRequestRef.current === request) {
          mealDbCategoriesRequestRef.current = null;
        }
      },
      () => {
        if (mealDbCategoriesRequestRef.current === request) {
          mealDbCategoriesRequestRef.current = null;
        }
        setIsMealDbCategoriesLoading(false);
        setMealDbCategoriesError(
          "Meal categories could not be loaded. Please try again."
        );
      }
    );

    return request;
  }

  function toggleMealDbCategory(category: string) {
    setSelectedMealDbCategories((currentCategories) => {
      if (currentCategories.includes(category)) {
        setMealDbCategoriesError("");
        return currentCategories.filter(
          (currentCategory) => currentCategory !== category
        );
      }

      if (currentCategories.length >= MEAL_CATEGORY_SELECTION_LIMIT) {
        setMealDbCategoriesError(
          `Choose up to ${MEAL_CATEGORY_SELECTION_LIMIT} meal categories.`
        );
        return currentCategories;
      }

      setMealDbCategoriesError("");
      return [...currentCategories, category];
    });
  }

  function toggleFridgeFilters() {
    const willOpen = !isFridgeFiltersOpen;
    setIsFridgeFiltersOpen(willOpen);

    if (willOpen) {
      void getMealDbCategories().catch(() => {
        // The request handler records a drawer-visible error state.
      });
    }
  }

  function getMealDbIngredientVocabulary(): Promise<string[]> {
    if (mealDbIngredientVocabularyRef.current) {
      return Promise.resolve(mealDbIngredientVocabularyRef.current);
    }

    if (mealDbIngredientVocabularyRequestRef.current) {
      return mealDbIngredientVocabularyRequestRef.current;
    }

    const request = safeApiFetch(INGREDIENT_LIST_API_URL)
      .then(extractMealDbIngredientVocabulary)
      .then((vocabulary) => {
        if (vocabulary.length === 0) {
          throw new Error("The recipe database returned no ingredients.");
        }

        mealDbIngredientVocabularyRef.current = vocabulary;
        saveMealDbIngredientVocabulary(vocabulary);
        return vocabulary;
      });

    mealDbIngredientVocabularyRequestRef.current = request;
    request.then(
      () => {
        if (mealDbIngredientVocabularyRequestRef.current === request) {
          mealDbIngredientVocabularyRequestRef.current = null;
        }
      },
      () => {
        if (mealDbIngredientVocabularyRequestRef.current === request) {
          mealDbIngredientVocabularyRequestRef.current = null;
        }
      }
    );

    return request;
  }

  function fetchFridgeSearchRecipeDetail(id: string): Promise<Recipe | null> {
    const cachedRecipe = fridgeRecipeDetailCacheRef.current.get(id);
    if (cachedRecipe) return Promise.resolve(cachedRecipe);

    const pendingRequest = fridgeRecipeDetailRequestsRef.current.get(id);
    if (pendingRequest) return pendingRequest;

    const request = safeApiFetch(LOOKUP_API_URL + encodeURIComponent(id))
      .then(extractApiRecipes)
      .then((results) => {
        const recipe = results.find((result) => result.idMeal === id) ?? null;
        if (recipe) {
          fridgeRecipeDetailCacheRef.current.set(id, recipe);
        }
        return recipe;
      })
      .catch(() => null);

    fridgeRecipeDetailRequestsRef.current.set(id, request);
    request.then(
      () => fridgeRecipeDetailRequestsRef.current.delete(id),
      () => fridgeRecipeDetailRequestsRef.current.delete(id)
    );

    return request;
  }

  function getFridgeSearchProgressMessage(
    processedCount: number,
    candidateCount: number,
    discoveryNote: string
  ): string {
    const progress = `Scored ${processedCount} of ${candidateCount} candidate recipes.`;
    return discoveryNote ? `${progress} ${discoveryNote}` : progress;
  }

  async function loadFridgeSearchRecipePage(
    runId: number,
    candidates: FridgeRecipeCandidate[],
    offset: number,
    fridge: FridgeItem[],
    replaceResults: boolean,
    discoveryNote = ""
  ) {
    const page = pageFridgeRecipeCandidates(
      candidates,
      offset,
      FRIDGE_RECIPE_PAGE_SIZE
    );

    if (page.candidates.length === 0) return;

    if (replaceResults) {
      setIsFridgeSearchLoading(true);
    } else {
      setIsFridgeSearchLoadingMore(true);
    }

    const recipesWithDetails = await mapWithConcurrency(
      page.candidates,
      FRIDGE_DETAIL_LOOKUP_CONCURRENCY,
      (candidate) => fetchFridgeSearchRecipeDetail(candidate.idMeal)
    );

    if (fridgeSearchRunRef.current !== runId) return;

    const loadedRecipes = recipesWithDetails.filter(
      (recipe): recipe is Recipe => recipe !== null
    );
    const nextReadinessById = replaceResults ? {} : { ...fridgeReadinessById };

    for (const recipe of loadedRecipes) {
      nextReadinessById[recipe.idMeal] = getRecipeFridgeReadiness(recipe, fridge);
    }

    const candidateById = new Map(
      candidates.map((candidate) => [candidate.idMeal, candidate])
    );

    setFridgeReadinessById(nextReadinessById);
    setRecipes((currentRecipes) => {
      const recipesById = new Map<string, Recipe>();
      if (!replaceResults) {
        for (const recipe of currentRecipes) {
          recipesById.set(recipe.idMeal, recipe);
        }
      }
      for (const recipe of loadedRecipes) {
        recipesById.set(recipe.idMeal, recipe);
      }

      return Array.from(recipesById.values()).sort((left, right) =>
        compareFridgeSearchRecipes(
          left,
          right,
          nextReadinessById,
          candidateById
        )
      );
    });

    const processedCount = page.nextOffset ?? candidates.length;
    setFridgeSearchProcessedCount(processedCount);
    setFridgeSearchNextOffset(page.nextOffset);
    setFridgeSearchMessage(
      getFridgeSearchProgressMessage(
        processedCount,
        candidates.length,
        discoveryNote
      )
    );
    setIsFridgeSearchError(false);
    setIsFridgeSearchLoading(false);
    setIsFridgeSearchLoadingMore(false);
  }

  async function searchWithFridge() {
    const selectedIngredients = fridgeSearchIngredients.filter((ingredient) =>
      selectedFridgeSearchKeys.includes(ingredient.key)
    );
    const hasIngredientFilters = selectedIngredients.length > 0;
    const hasMealCategoryFilters = selectedMealDbCategories.length > 0;

    if (!hasIngredientFilters && !hasMealCategoryFilters) {
      setFridgeSearchMessage(
        "Choose at least one fridge ingredient or meal category to search."
      );
      setIsFridgeSearchError(true);
      return;
    }

    setIsFridgeFiltersOpen(false);
    const runId = fridgeSearchRunRef.current + 1;
    fridgeSearchRunRef.current = runId;
    const fridge = readFridge().filter(
      (item) => Number.isFinite(item.quantity) && item.quantity > 0
    );

    setIsFridgeSearchActive(true);
    setIsFridgeSearchLoading(true);
    setIsFridgeSearchLoadingMore(false);
    setFridgeSearchCandidates([]);
    setFridgeSearchNextOffset(null);
    setFridgeSearchProcessedCount(0);
    setFridgeReadinessById({});
    setShowFavorites(false);
    setShowMyRecipes(false);
    setSelectedRecipe(null);
    setRecipes([]);
    setMessage("");
    setIsError(false);
    setFridgeSearchMessage("Finding recipes that match your selected filters...");
    setIsFridgeSearchError(false);

    try {
      const unresolvedLabels: string[] = [];
      const resolvedQueries = new Map<string, string>();

      if (hasIngredientFilters) {
        const vocabulary = await getMealDbIngredientVocabulary();
        if (fridgeSearchRunRef.current !== runId) return;

        for (const ingredient of selectedIngredients) {
          const resolved = resolveMealDbIngredient(ingredient.name, vocabulary);
          if (!resolved) {
            unresolvedLabels.push(ingredient.name);
            continue;
          }

          if (!resolvedQueries.has(resolved.query)) {
            resolvedQueries.set(resolved.query, resolved.canonicalIngredient);
          }
        }
      }

      if (resolvedQueries.size === 0 && !hasMealCategoryFilters) {
        setFridgeSearchMessage(
          "The recipe database does not recognize the selected ingredient names yet."
        );
        setIsFridgeSearchError(true);
        setIsFridgeSearchLoading(false);
        return;
      }

      const filterRequests = [
        ...Array.from(resolvedQueries.keys()).map((query) => ({
          source: "ingredient" as const,
          queryKey: `ingredient:${query}`,
          url: INGREDIENT_FILTER_API_URL + encodeURIComponent(query),
        })),
        ...selectedMealDbCategories.map((category) => ({
          source: "category" as const,
          queryKey: `category:${category.toLowerCase()}`,
          url: CATEGORY_FILTER_API_URL + encodeURIComponent(category),
        })),
      ];

      const settledFilterResults = await Promise.allSettled(
        filterRequests.map(async (request) => ({
          source: request.source,
          queryKey: request.queryKey,
          meals: extractMealDbFilterSummaries(await safeApiFetch(request.url)),
        }))
      );

      if (fridgeSearchRunRef.current !== runId) return;

      const ingredientFilterGroups: MealDbFilterResultGroup[] = [];
      const categoryFilterGroups: MealDbFilterResultGroup[] = [];
      let failedIngredientFilterCount = 0;
      let failedCategoryFilterCount = 0;

      for (const [index, result] of settledFilterResults.entries()) {
        if (result.status === "fulfilled") {
          const group = {
            queryKey: result.value.queryKey,
            meals: result.value.meals,
          };
          if (result.value.source === "ingredient") {
            ingredientFilterGroups.push(group);
          } else {
            categoryFilterGroups.push(group);
          }
          continue;
        }

        const failedRequest = filterRequests[index];
        if (failedRequest?.source === "ingredient") {
          failedIngredientFilterCount += 1;
        } else {
          failedCategoryFilterCount += 1;
        }
      }

      const ingredientCandidates = aggregateFridgeRecipeCandidates(
        ingredientFilterGroups
      );
      const categoryCandidates = aggregateFridgeRecipeCandidates(
        categoryFilterGroups
      );
      const allCandidates = aggregateFridgeRecipeCandidates([
        ...ingredientFilterGroups,
        ...categoryFilterGroups,
      ]);
      const ingredientIds = new Set(
        ingredientCandidates.map((candidate) => candidate.idMeal)
      );
      const categoryIds = new Set(
        categoryCandidates.map((candidate) => candidate.idMeal)
      );
      const candidates =
        resolvedQueries.size > 0 && hasMealCategoryFilters
          ? allCandidates.filter(
              (candidate) =>
                ingredientIds.has(candidate.idMeal) &&
                categoryIds.has(candidate.idMeal)
            )
          : resolvedQueries.size > 0
            ? ingredientCandidates
            : categoryCandidates;
      const discoveryNotes: string[] = [];

      if (unresolvedLabels.length > 0) {
        discoveryNotes.push(
          `${unresolvedLabels.length} selected ingredient${
            unresolvedLabels.length === 1 ? " was" : "s were"
          } not recognized by TheMealDB.`
        );
      }

      if (failedIngredientFilterCount > 0) {
        discoveryNotes.push(
          `${failedIngredientFilterCount} ingredient filter${
            failedIngredientFilterCount === 1 ? " failed" : "s failed"
          } to load.`
        );
      }

      if (failedCategoryFilterCount > 0) {
        discoveryNotes.push(
          `${failedCategoryFilterCount} meal category filter${
            failedCategoryFilterCount === 1 ? " failed" : "s failed"
          } to load.`
        );
      }

      if (candidates.length === 0) {
        const failedFilterCount =
          failedIngredientFilterCount + failedCategoryFilterCount;
        setFridgeSearchMessage(
          failedFilterCount === filterRequests.length
            ? "Unable to load recipes from TheMealDB. Please try again."
            : "No recipes matched your selected filters."
        );
        setIsFridgeSearchError(failedFilterCount === filterRequests.length);
        setIsFridgeSearchLoading(false);
        return;
      }

      setFridgeSearchCandidates(candidates);
      await loadFridgeSearchRecipePage(
        runId,
        candidates,
        0,
        fridge,
        true,
        discoveryNotes.join(" ")
      );
    } catch {
      if (fridgeSearchRunRef.current !== runId) return;

      setFridgeSearchMessage(
        "Unable to prepare the recipe ingredient search. Please try again."
      );
      setIsFridgeSearchError(true);
      setIsFridgeSearchLoading(false);
    }
  }

  function loadMoreFridgeRecipes() {
    if (
      fridgeSearchNextOffset === null ||
      isFridgeSearchLoadingMore ||
      isFridgeSearchLoading
    ) {
      return;
    }

    void loadFridgeSearchRecipePage(
      fridgeSearchRunRef.current,
      fridgeSearchCandidates,
      fridgeSearchNextOffset,
      readFridge().filter(
        (item) => Number.isFinite(item.quantity) && item.quantity > 0
      ),
      false
    );
  }

  // ===================================================
  // SEARCH RECIPES
  // ===================================================

  async function searchRecipes(query: string) {
    const safeQuery = cleanText(query);

    if (
      !safeQuery ||
      safeQuery.length > MAX_SEARCH_LENGTH
    ) {
      showMessage("Please enter a valid search term.", true);
      return;
    }

    clearFridgeSearchResults();
    setIsLoading(true);
    setIsError(false);
    setShowFavorites(false);
    setShowMyRecipes(false);
    setSelectedRecipe(null);
    setMessage(`Searching for "${safeQuery}"...`);
    setRecipes([]);

    const searchTerm = safeQuery
      .toLowerCase()
      .replace(/\s+/g, " ");

    // Search custom recipes locally.
    const matchingCustomRecipes = customRecipes.filter(
      (recipe) => {
        const searchableText = [
          recipe.strMeal,
          recipe.strCategory,
          recipe.strArea,
          recipe.strInstructions,
          ...Array.from({ length: 20 }, (_, i) =>
            recipe[`strIngredient${i + 1}`] || ""
          ),
        ]
          .join(" ")
          .toLowerCase()
          .replace(/\s+/g, " ");

        return searchableText.includes(searchTerm);
      }
    );

    try {
      const data = await safeApiFetch(
        SEARCH_API_URL + encodeURIComponent(safeQuery)
      );

      const onlineRecipes = extractApiRecipes(data);

      // Custom recipes appear first.
      const combinedRecipes = Array.from(
        new Map(
          [...matchingCustomRecipes, ...onlineRecipes].map(
            (recipe) => [recipe.idMeal, recipe]
          )
        ).values()
      );

      const matchedSearchResults = evaluateRecipeSearchMatches(
        combinedRecipes,
        readFridge().filter(
          (item) => Number.isFinite(item.quantity) && item.quantity > 0
        )
      );

      setRecipes(matchedSearchResults.recipes);
      setFridgeReadinessById(matchedSearchResults.readinessById);
      setIsFridgeSearchActive(true);

      if (combinedRecipes.length === 0) {
        showMessage(`No recipes found for "${safeQuery}".`);
      } else {
        setMessage("");
      }
    } catch {
      // Custom recipes still work if the API is unavailable.
      const matchedSearchResults = evaluateRecipeSearchMatches(
        matchingCustomRecipes,
        readFridge().filter(
          (item) => Number.isFinite(item.quantity) && item.quantity > 0
        )
      );

      setRecipes(matchedSearchResults.recipes);
      setFridgeReadinessById(matchedSearchResults.readinessById);
      setIsFridgeSearchActive(true);

      if (matchingCustomRecipes.length > 0) {
        showMessage(
          "Online search is unavailable. Showing your own matching recipes."
        );
      } else {
        showMessage(
          "Unable to contact the recipe database. Please try again.",
          true
        );
      }
    } finally {
      setIsLoading(false);
    }
  }

  // ===================================================
  // RANDOM RECIPE
  // ===================================================

  async function getRandomRecipe() {
    clearFridgeSearchResults();
    setIsLoading(true);
    setIsError(false);
    setShowFavorites(false);
    setShowMyRecipes(false);
    setSelectedRecipe(null);
    setRecipes([]);
    setMessage("Fetching a random recipe...");

    try {
      const data = await safeApiFetch(RANDOM_API_URL);

      const results = extractApiRecipes(data);

      if (results.length > 0) {
        setRecipes(results);
        setMessage("");
      } else {
        showMessage("No random recipe was returned.", true);
      }
    } catch {
      showMessage(
        "Unable to retrieve a random recipe. Please try again.",
        true
      );
    } finally {
      setIsLoading(false);
    }
  }

  // ===================================================
  // RECIPE DETAILS
  // ===================================================

  async function getRecipeDetails(id: string) {
    // Only allow valid numeric TheMealDB IDs.
    if (!/^\d{1,20}$/.test(id)) {
      showMessage("Invalid recipe ID.", true);
      return;
    }

    setSelectedRecipe(null);
    setIsLoading(true);

    try {
      const data = await safeApiFetch(
        LOOKUP_API_URL + encodeURIComponent(id)
      );

      const results = extractApiRecipes(data);

      // Ensure the API returned the requested recipe.
      const recipe = results.find(
        (item) => item.idMeal === id
      );

      if (recipe) {
        setSelectedRecipe(recipe);
      } else {
        showMessage("Recipe details could not be found.", true);
      }
    } catch {
      showMessage("Failed to load recipe details.", true);
    } finally {
      setIsLoading(false);
    }
  }

  function openRecipe(recipe: Recipe) {
    const validRecipe = normalizeRecipe(recipe);

    if (!validRecipe) {
      showMessage("This recipe contains invalid data.", true);
      return;
    }

    if (validRecipe.idMeal.startsWith("custom-")) {
      setSelectedRecipe(validRecipe);
    } else {
      getRecipeDetails(validRecipe.idMeal);
    }
  }

  // ===================================================
  // FAVORITES
  // ===================================================

  function toggleFavorite(recipe: Recipe) {
    const validRecipe = normalizeRecipe(recipe);

    if (!validRecipe) {
      showMessage("Unable to favorite this recipe.", true);
      return;
    }

    const alreadyFavorite = favorites.some(
      (favorite) => favorite.idMeal === validRecipe.idMeal
    );

    if (!alreadyFavorite && favorites.length >= MAX_FAVORITES) {
      showMessage("You can save up to 100 favorites.", true);
      return;
    }

    setFavorites((prev) =>
      alreadyFavorite
        ? prev.filter(
          (favorite) =>
            favorite.idMeal !== validRecipe.idMeal
        )
        : [...prev, validRecipe]
    );
  }

  // ===================================================
  // INGREDIENT MANAGEMENT
  // ===================================================

  function addIngredient() {
    if (ingredients.length >= MAX_INGREDIENTS) {
      showMessage("Maximum of 30 ingredients allowed.", true);
      return;
    }

    setIngredients((prev) => [
      ...prev,
      { name: "", measure: "" },
    ]);
  }

  function removeIngredient(index: number) {
    setIngredients((prev) =>
      prev.filter((_, i) => i !== index)
    );
  }

  function updateIngredient(
    index: number,
    field: keyof Ingredient,
    value: string
  ) {
    const limit =
      field === "name"
        ? MAX_INGREDIENT_LENGTH
        : MAX_MEASURE_LENGTH;

    setIngredients((prev) =>
      prev.map((ingredient, i) =>
        i === index
          ? {
            ...ingredient,
            [field]: value.slice(0, limit),
          }
          : ingredient
      )
    );
  }

  // ===================================================
  // ADD RECIPE
  // ===================================================

  function handleAddRecipe(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (customRecipes.length >= MAX_CUSTOM_RECIPES) {
      showMessage("You can save up to 100 custom recipes.", true);
      return;
    }

    const name = cleanText(newRecipe.strMeal);
    const instructions = cleanText(newRecipe.strInstructions);

    if (!isValidText(name, MAX_NAME_LENGTH, true)) {
      showMessage("Please enter a valid recipe name.", true);
      return;
    }

    if (
      !isValidText(
        instructions,
        MAX_INSTRUCTIONS_LENGTH,
        true
      )
    ) {
      showMessage(
        "Instructions are required and must be under 5,000 characters.",
        true
      );
      return;
    }

    const imageUrl = newRecipe.strMealThumb.trim();
    const youtubeUrl = newRecipe.strYoutube.trim();
    const sourceUrl = newRecipe.strSource.trim();

    if (
      !isSafeUrl(imageUrl) ||
      !isSafeUrl(youtubeUrl) ||
      !isSafeUrl(sourceUrl)
    ) {
      showMessage(
        "Please use valid HTTPS URLs for images and external links.",
        true
      );
      return;
    }

    const validIngredients = ingredients
      .filter((ingredient) => ingredient.name.trim())
      .map((ingredient) => ({
        name: cleanText(ingredient.name),
        measure: cleanText(ingredient.measure),
      }));

    if (validIngredients.length === 0) {
      showMessage("Please enter at least one ingredient.", true);
      return;
    }

    if (validIngredients.length > MAX_INGREDIENTS) {
      showMessage("Maximum of 30 ingredients allowed.", true);
      return;
    }

    // Generate a unique ID.
    const uniqueId =
      typeof crypto !== "undefined" &&
        typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const recipe: Recipe = {
      idMeal: `custom-${uniqueId}`,
      strMeal: name,
      strMealThumb: imageUrl,
      strCategory: cleanText(newRecipe.strCategory),
      strArea: cleanText(newRecipe.strArea),
      strInstructions: instructions,
      strYoutube: youtubeUrl,
      strSource: sourceUrl,
    };

    validIngredients.forEach((ingredient, index) => {
      recipe[`strIngredient${index + 1}`] = ingredient.name;
      recipe[`strMeasure${index + 1}`] = ingredient.measure;
    });

    const validatedRecipe = normalizeRecipe(recipe, false);

    if (!validatedRecipe) {
      showMessage("Recipe validation failed. Please check your input.", true);
      return;
    }

    setCustomRecipes((prev) => [...prev, validatedRecipe]);

    setNewRecipe(emptyRecipe);
    setIngredients([{ name: "", measure: "" }]);

    setShowAddModal(false);
    setShowFavorites(false);
    setShowMyRecipes(true);
    setRecipes([]);

    showMessage("Your recipe was added successfully!");
  }

  // ===================================================
  // DELETE RECIPE
  // ===================================================

  function deleteCustomRecipe(id: string) {
    if (!id.startsWith("custom-")) return;

    setCustomRecipes((prev) =>
      prev.filter((recipe) => recipe.idMeal !== id)
    );

    setFavorites((prev) =>
      prev.filter((recipe) => recipe.idMeal !== id)
    );

    setSelectedRecipe(null);
    showMessage("Recipe deleted.");
  }

  // ===================================================
  // CLOSE ADD RECIPE MODAL
  // ===================================================

  function closeAddModal() {
    setShowAddModal(false);
    setNewRecipe(emptyRecipe);
    setIngredients([{ name: "", measure: "" }]);
  }

  // ===================================================
  // DISPLAY INGREDIENTS
  // ===================================================

  function displayIngredients(recipe: Recipe) {
    const ingredientList = [];
    const plan = getRecipeFridgeReadiness(
      recipe,
      readFridge().filter(
        (item) => Number.isFinite(item.quantity) && item.quantity > 0
      )
    ).plan;
    let planIndex = 0;

    for (let i = 1; i <= 20; i++) {
      const ingredient = recipe[`strIngredient${i}`]?.trim();
      const measure = recipe[`strMeasure${i}`]?.trim();

      if (ingredient) {
        const planLine = plan[planIndex];
        planIndex += 1;
        const isAvailable = planLine?.status === "have-enough";

        ingredientList.push(
          <li className="recipe-detail-ingredient" key={i}>
            <span className="recipe-detail-ingredient-name">
              {measure ? `${measure} ` : ""}
              {ingredient}
            </span>
            <span className="recipe-detail-ingredient-availability">
              <strong
                className={
                  isAvailable
                    ? "ingredient-availability available"
                    : "ingredient-availability needed"
                }
              >
                {isAvailable ? "Available" : "Need"}
              </strong>
              {!isAvailable && planLine?.buy && (
                <span className="ingredient-needed-amount">
                  {formatIngredientQuantity(
                    planLine.buy.quantity,
                    planLine.buy.unit
                  )}
                </span>
              )}
            </span>
          </li>
        );
      }
    }

    return ingredientList;
  }

  // ===================================================
  // DISPLAYED RECIPES
  // ===================================================

  const displayedRecipes = showFavorites
    ? favorites
    : showMyRecipes
      ? customRecipes
      : recipes;

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="recipe-finder-container">
      <h1>Recipe Finder</h1>

      {/* SEARCH */}

      <div className="recipe-search-controls">
        <form
          className="search-box"
          onSubmit={(e) => {
            e.preventDefault();
            searchRecipes(searchInput);
          }}
        >
          <input
            type="text"
            placeholder="Search for recipe"
            value={searchInput}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(e) => setSearchInput(e.target.value)}
          />

          <button type="submit" disabled={isLoading}>
            Search
          </button>
        </form>

        <button
          type="button"
          className={`recipe-filters-button ${
            isFridgeFiltersOpen ? "active" : ""
          }`}
          aria-expanded={isFridgeFiltersOpen}
          aria-controls="recipe-filters-panel"
          onClick={toggleFridgeFilters}
        >
          Filters
          {selectedFridgeSearchKeys.length + selectedMealDbCategories.length >
            0 && (
            <span className="recipe-filter-count">
              {selectedFridgeSearchKeys.length + selectedMealDbCategories.length}
            </span>
          )}
        </button>
      </div>

      {isFridgeFiltersOpen && (
        <div
          className="recipe-filters-overlay"
          onClick={() => setIsFridgeFiltersOpen(false)}
        >
          <aside
            className="recipe-filters-panel"
            id="recipe-filters-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="recipe-filters-heading"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="recipe-filters-panel-heading">
              <div>
                <p className="fridge-recipe-search-eyebrow">Recipe discovery</p>
                <h2 id="recipe-filters-heading">Filters</h2>
              </div>
              <button
                type="button"
                className="recipe-filters-close"
                onClick={() => setIsFridgeFiltersOpen(false)}
                aria-label="Close filters"
              >
                ×
              </button>
            </div>

            <section className="recipe-filter-group" aria-labelledby="fridge-filter-heading">
              <div className="recipe-filter-group-heading">
                <div>
                  <h3 id="fridge-filter-heading">Ingredients in my fridge</h3>
                  <p>
                    Choose up to {FRIDGE_SEARCH_SELECTION_LIMIT} ingredients to
                    find recipes, then we&apos;ll rank them by your full fridge.
                  </p>
                </div>
                <button
                  type="button"
                  className="fridge-refresh-button"
                  onClick={refreshFridgeSearchIngredients}
                  disabled={isFridgeSearchLoading || isFridgeSearchLoadingMore}
                >
                  Refresh
                </button>
              </div>

              {fridgeSearchIngredients.length === 0 ? (
                <p className="fridge-recipe-search-empty">
                  Add ingredients to My Fridge before searching for recipes.
                </p>
              ) : (
                <div className="fridge-category-filters">
                  {CATEGORY_ORDER.map((category) => {
                    const categoryIngredients = fridgeSearchIngredients.filter(
                      (ingredient) => ingredient.category === category
                    );
                    const selectedCategoryCount = categoryIngredients.filter(
                      (ingredient) =>
                        selectedFridgeSearchKeys.includes(ingredient.key)
                    ).length;

                    if (categoryIngredients.length === 0) return null;

                    return (
                      <details className="fridge-category-filter" key={category}>
                        <summary>
                          <span>{category}</span>
                          <span className="fridge-category-filter-count">
                            {selectedCategoryCount > 0
                              ? `${selectedCategoryCount} selected · `
                              : ""}
                            {categoryIngredients.length}
                          </span>
                        </summary>
                        <div
                          className="fridge-ingredient-options"
                          role="group"
                          aria-label={`${category} fridge ingredients to search`}
                        >
                          {categoryIngredients.map((ingredient) => {
                            const isSelected = selectedFridgeSearchKeys.includes(
                              ingredient.key
                            );

                            return (
                              <label
                                className={`fridge-ingredient-option ${
                                  isSelected ? "selected" : ""
                                }`}
                                key={ingredient.key}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  disabled={
                                    (selectedFridgeSearchKeys.length >=
                                      FRIDGE_SEARCH_SELECTION_LIMIT &&
                                      !isSelected) ||
                                    isFridgeSearchLoading ||
                                    isFridgeSearchLoadingMore
                                  }
                                  onChange={() =>
                                    toggleFridgeSearchIngredient(ingredient.key)
                                  }
                                />
                                <span>{ingredient.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </details>
                    );
                  })}
                </div>
              )}
            </section>

            <section
              className="recipe-filter-group"
              aria-labelledby="meal-category-filter-heading"
            >
              <div className="recipe-filter-group-heading">
                <div>
                  <h3 id="meal-category-filter-heading">Meal categories</h3>
                  <p>
                    Narrow recipe results by meal categories and dietary restrictions.
                    Choose up to {MEAL_CATEGORY_SELECTION_LIMIT}.
                  </p>
                </div>
              </div>

              {isMealDbCategoriesLoading ? (
                <p className="meal-category-filter-status">Loading meal categories...</p>
              ) : mealDbCategoriesError ? (
                <div className="meal-category-filter-error">
                  <p>{mealDbCategoriesError}</p>
                  <button
                    type="button"
                    className="fridge-refresh-button"
                    onClick={() => {
                      void getMealDbCategories().catch(() => {
                        // The request handler records a drawer-visible error state.
                      });
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <details className="meal-category-filter">
                  <summary>
                    <span>Browse categories</span>
                    <span className="fridge-category-filter-count">
                      {selectedMealDbCategories.length > 0
                        ? `${selectedMealDbCategories.length} selected · `
                        : ""}
                      {mealDbCategories.length}
                    </span>
                  </summary>
                  <div
                    className="meal-category-options"
                    role="group"
                    aria-label="TheMealDB meal categories"
                  >
                    {mealDbCategories.map((category) => {
                      const isSelected = selectedMealDbCategories.includes(
                        category
                      );

                      return (
                        <label
                          className={`meal-category-option ${
                            isSelected ? "selected" : ""
                          }`}
                          key={category}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={
                              (selectedMealDbCategories.length >=
                                MEAL_CATEGORY_SELECTION_LIMIT &&
                                !isSelected) ||
                              isFridgeSearchLoading ||
                              isFridgeSearchLoadingMore
                            }
                            onChange={() => toggleMealDbCategory(category)}
                          />
                          <span>{category}</span>
                        </label>
                      );
                    })}
                  </div>
                </details>
              )}
            </section>

            <div className="recipe-filters-panel-actions">
              <span aria-live="polite">
                {selectedFridgeSearchKeys.length} ingredient
                {selectedFridgeSearchKeys.length === 1 ? "" : "s"} ·{" "}
                {selectedMealDbCategories.length} categor
                {selectedMealDbCategories.length === 1 ? "y" : "ies"} selected
              </span>
              <button
                type="button"
                className="fridge-search-button"
                onClick={() => void searchWithFridge()}
                disabled={
                  (selectedFridgeSearchKeys.length === 0 &&
                    selectedMealDbCategories.length === 0) ||
                  isFridgeSearchLoading ||
                  isFridgeSearchLoadingMore ||
                  isLoading
                }
              >
                {isFridgeSearchLoading ? "Finding recipes..." : "Find recipes"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MAIN BUTTONS */}

      <div className="random-button-container">
        <button
          className="random-button"
          onClick={getRandomRecipe}
          disabled={isLoading}
        >
          Get Random Recipe
        </button>

        <button
          className="add-recipe-button"
          onClick={() => setShowAddModal(true)}
        >
          + Add Recipe
        </button>

        <button
          className={`favorites-button own-recipes-button ${showMyRecipes ? "active" : ""
            }`}
          onClick={() => {
            clearFridgeSearchResults();
            setShowMyRecipes((prev) => !prev);
            setShowFavorites(false);
            setRecipes([]);
            setMessage("");
          }}
        >
          My Own Recipes ({customRecipes.length})
        </button>

        <button
          className={`favorites-button ${showFavorites ? "active" : ""
            }`}
          onClick={() => {
            clearFridgeSearchResults();
            setShowFavorites((prev) => !prev);
            setShowMyRecipes(false);
            setRecipes([]);
            setMessage("");
          }}
        >
          ♥ Favorites ({favorites.length})
        </button>
      </div>

      {/* MESSAGES */}

      {message && (
        <div
          className={`message ${isError ? "error" : ""} ${isLoading ? "loading" : ""
            }`}
        >
          {message}
        </div>
      )}

      {fridgeSearchMessage && (
        <div
          className={`message fridge-search-message ${
            isFridgeSearchError ? "error" : ""
          } ${isFridgeSearchLoading ? "loading" : ""}`}
          aria-live="polite"
        >
          {fridgeSearchMessage}
        </div>
      )}

      {showMyRecipes && (
        <h2 className="favorites-heading">
          My Own Recipes
        </h2>
      )}

      {showFavorites && (
        <h2 className="favorites-heading">
          My Favorite Recipes
        </h2>
      )}

      {showMyRecipes && displayedRecipes.length === 0 && (
        <div className="message">
          You haven't created any recipes yet. Click + Add Recipe to make your first one!
        </div>
      )}

      {showFavorites && displayedRecipes.length === 0 && (
        <div className="message">
          You haven't added any favorites yet. Click the heart on a recipe to save it here!
        </div>
      )}

      {/* RECIPE RESULTS */}

      <div className="results-grid">
        {displayedRecipes.map((recipe) => {
          const readiness = isFridgeSearchActive
            ? fridgeReadinessById[recipe.idMeal]
            : undefined;

          return (
          <div className="recipe-item" key={recipe.idMeal}>
            <div
              className="recipe-card-image"
              onClick={() => openRecipe(recipe)}
            >
              {isSafeUrl(recipe.strMealThumb) &&
                recipe.strMealThumb && (
                  <img
                    src={recipe.strMealThumb}
                    alt={recipe.strMeal}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                )}

              <button
                type="button"
                className={`favorite-heart ${favorites.some(
                  (favorite) =>
                    favorite.idMeal === recipe.idMeal
                )
                  ? "favorited"
                  : ""
                  }`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(recipe);
                }}
                aria-label={
                  favorites.some(
                    (favorite) =>
                      favorite.idMeal === recipe.idMeal
                  )
                    ? "Remove from favorites"
                    : "Add to favorites"
                }
              >
                {favorites.some(
                  (favorite) =>
                    favorite.idMeal === recipe.idMeal
                )
                  ? "♥"
                  : "♡"}
              </button>
            </div>

            <h3 onClick={() => openRecipe(recipe)}>
              {recipe.strMeal}
            </h3>

            {readiness && (
              <div className="fridge-recipe-readiness">
                {readiness.totalIngredientCount === 0 ? (
                  <span className="fridge-recipe-readiness-copy">
                    Recipe ingredients unavailable
                  </span>
                ) : (
                  <>
                    <strong
                      className={
                        readiness.isReadyToCook
                          ? "fridge-recipe-ready"
                          : "fridge-recipe-needs"
                      }
                    >
                      {readiness.isReadyToCook
                        ? "Ready to cook"
                        : `${Math.round(readiness.readyRatio * 100)}% ready`}
                    </strong>
                    <span className="fridge-recipe-readiness-copy">
                      {readiness.haveEnoughCount} of {readiness.totalIngredientCount}{" "}
                      ingredients on hand
                    </span>
                    {!readiness.isReadyToCook && (
                      <span className="fridge-recipe-readiness-copy">
                        Needs {readiness.missingOrToBuyCount} item
                        {readiness.missingOrToBuyCount === 1 ? "" : "s"}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}

            {recipe.idMeal.startsWith("custom-") && (
              <span className="custom-recipe-label">
                My Recipe
              </span>
            )}
          </div>
          );
        })}
      </div>

      {isFridgeSearchActive && fridgeSearchNextOffset !== null && (
        <div className="fridge-load-more">
          <button
            type="button"
            className="fridge-search-button"
            onClick={loadMoreFridgeRecipes}
            disabled={isFridgeSearchLoadingMore || isFridgeSearchLoading}
          >
            {isFridgeSearchLoadingMore
              ? "Loading recipes..."
              : `Load ${Math.min(
                  FRIDGE_RECIPE_PAGE_SIZE,
                  fridgeSearchCandidates.length - fridgeSearchProcessedCount
                )} more recipes`}
          </button>
        </div>
      )}

      {/* ============================================= */}
      {/* ADD RECIPE MODAL */}
      {/* ============================================= */}

      {showAddModal && (
        <div
          className="modal-container"
          onClick={closeAddModal}
        >
          <div
            className="modal-content add-recipe-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close-btn"
              onClick={closeAddModal}
              type="button"
            >
              +
            </button>

            <h2>Add a New Recipe</h2>

            <form onSubmit={handleAddRecipe}>
              <label>Recipe Name *</label>

              <input
                type="text"
                required
                maxLength={MAX_NAME_LENGTH}
                value={newRecipe.strMeal}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strMeal: e.target.value,
                  })
                }
                placeholder="Enter recipe name"
              />

              <label>Image URL (Optional)</label>

              <input
                type="url"
                maxLength={2048}
                value={newRecipe.strMealThumb}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strMealThumb: e.target.value,
                  })
                }
                placeholder="https://example.com/image.jpg"
              />

              <label>Category</label>

              <input
                type="text"
                maxLength={MAX_CATEGORY_LENGTH}
                value={newRecipe.strCategory}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strCategory: e.target.value,
                  })
                }
                placeholder="e.g. Dessert, Seafood, Pasta"
              />

              <label>Cuisine / Area</label>

              <input
                type="text"
                maxLength={MAX_CATEGORY_LENGTH}
                value={newRecipe.strArea}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strArea: e.target.value,
                  })
                }
                placeholder="e.g. Italian, Mexican"
              />

              <h3>Ingredients</h3>

              {ingredients.map((ingredient, index) => (
                <div
                  className="ingredient-input-row"
                  key={index}
                >
                  <input
                    type="text"
                    maxLength={MAX_MEASURE_LENGTH}
                    placeholder="Measurement"
                    value={ingredient.measure}
                    onChange={(e) =>
                      updateIngredient(
                        index,
                        "measure",
                        e.target.value
                      )
                    }
                  />

                  <input
                    type="text"
                    maxLength={MAX_INGREDIENT_LENGTH}
                    placeholder="Ingredient"
                    value={ingredient.name}
                    onChange={(e) =>
                      updateIngredient(
                        index,
                        "name",
                        e.target.value
                      )
                    }
                  />

                  {ingredients.length > 1 && (
                    <button
                      type="button"
                      className="remove-ingredient-button"
                      onClick={() => removeIngredient(index)}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                className="add-ingredient-button"
                onClick={addIngredient}
                disabled={ingredients.length >= MAX_INGREDIENTS}
              >
                + Add Ingredient
              </button>

              <label>Instructions *</label>

              <textarea
                required
                maxLength={MAX_INSTRUCTIONS_LENGTH}
                value={newRecipe.strInstructions}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strInstructions: e.target.value,
                  })
                }
                placeholder="Enter cooking instructions..."
                rows={6}
              />

              <label>YouTube URL (Optional)</label>

              <input
                type="url"
                maxLength={2048}
                value={newRecipe.strYoutube}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strYoutube: e.target.value,
                  })
                }
                placeholder="https://youtube.com/..."
              />

              <label>Original Source URL (Optional)</label>

              <input
                type="url"
                maxLength={2048}
                value={newRecipe.strSource}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strSource: e.target.value,
                  })
                }
                placeholder="https://..."
              />

              <button
                type="submit"
                className="save-recipe-button"
              >
                Save Recipe
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ============================================= */}
      {/* RECIPE DETAILS MODAL */}
      {/* ============================================= */}

      {selectedRecipe && (
        <div
          className="modal-container"
          onClick={() => setSelectedRecipe(null)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close-btn"
              onClick={() => setSelectedRecipe(null)}
              type="button"
            >
              +
            </button>

            <div id="recipe-details-content">
              <h2>{selectedRecipe.strMeal}</h2>

              {isSafeUrl(selectedRecipe.strMealThumb) &&
                selectedRecipe.strMealThumb && (
                  <img
                    src={selectedRecipe.strMealThumb}
                    alt={selectedRecipe.strMeal}
                    referrerPolicy="no-referrer"
                  />
                )}

              {selectedRecipe.strCategory && (
                <h3>
                  Category: {selectedRecipe.strCategory}
                </h3>
              )}

              {selectedRecipe.strArea && (
                <h3>
                  Area: {selectedRecipe.strArea}
                </h3>
              )}

              <h3>Ingredients</h3>

              <ul className="recipe-detail-ingredient-list">
                {displayIngredients(selectedRecipe)}
              </ul>

              <h3>Instructions</h3>

              <p style={{ whiteSpace: "pre-line" }}>
                {selectedRecipe.strInstructions ||
                  "Instructions not available."}
              </p>

              {isSafeUrl(selectedRecipe.strYoutube) &&
                selectedRecipe.strYoutube && (
                  <div className="video-wrapper">
                    <h3>Video Recipe</h3>

                    <a
                      href={selectedRecipe.strYoutube}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Watch on YouTube
                    </a>
                  </div>
                )}

              {isSafeUrl(selectedRecipe.strSource) &&
                selectedRecipe.strSource && (
                  <div className="source-wrapper">
                    <a
                      href={selectedRecipe.strSource}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Original Source
                    </a>
                  </div>
                )}

              <button
                className={`modal-favorite-button ${favorites.some(
                  (favorite) =>
                    favorite.idMeal === selectedRecipe.idMeal
                )
                  ? "favorited"
                  : ""
                  }`}
                onClick={() => toggleFavorite(selectedRecipe)}
                type="button"
              >
                {favorites.some(
                  (favorite) =>
                    favorite.idMeal === selectedRecipe.idMeal
                )
                  ? "♥ Remove from Favorites"
                  : "♡ Add to Favorites"}
              </button>

              <AddToGroceryButton recipe={selectedRecipe} />
              <AddToCalendarButton recipe={selectedRecipe} />

              {selectedRecipe.idMeal.startsWith("custom-") && (
                <button
                  className="delete-recipe-button"
                  onClick={() =>
                    deleteCustomRecipe(selectedRecipe.idMeal)
                  }
                  type="button"
                >
                  Delete Recipe
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
