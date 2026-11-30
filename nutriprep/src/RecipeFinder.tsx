import { useEffect, useState } from "react";
import "./RecipeFinder.css";
import { AddToGroceryButton } from "./components/AddToGroceryButton";
import { AddToCalendarButton } from "./components/AddToCalendarButton";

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

const CUSTOM_STORAGE_KEY = "customRecipes";
const FAVORITES_STORAGE_KEY = "favoriteRecipes";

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

      setRecipes(combinedRecipes);

      if (combinedRecipes.length === 0) {
        showMessage(`No recipes found for "${safeQuery}".`);
      } else {
        setMessage("");
      }
    } catch {
      // Custom recipes still work if the API is unavailable.
      setRecipes(matchingCustomRecipes);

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

    for (let i = 1; i <= 20; i++) {
      const ingredient = recipe[`strIngredient${i}`]?.trim();
      const measure = recipe[`strMeasure${i}`]?.trim();

      if (ingredient) {
        ingredientList.push(
          <li key={i}>
            {measure ? `${measure} ` : ""}
            {ingredient}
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
        {displayedRecipes.map((recipe) => (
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

            {recipe.idMeal.startsWith("custom-") && (
              <span className="custom-recipe-label">
                My Recipe
              </span>
            )}
          </div>
        ))}
      </div>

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

              <ul>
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