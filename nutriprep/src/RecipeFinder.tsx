
import { useEffect, useState } from "react";
import "./RecipeFinder.css";
import { AddToGroceryButton } from "./components/AddToGroceryButton";

const SEARCH_API_URL =
  "https://www.themealdb.com/api/json/v1/1/search.php?s=";
const RANDOM_API_URL =
  "https://www.themealdb.com/api/json/v1/1/random.php";
const LOOKUP_API_URL =
  "https://www.themealdb.com/api/json/v1/1/lookup.php?i=";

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

export default function RecipeFinder() {
  const [searchInput, setSearchInput] = useState("");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] =
    useState<Recipe | null>(null);

  const [customRecipes, setCustomRecipes] = useState<Recipe[]>(() => {
    try {
      const saved = localStorage.getItem("customRecipes");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [favorites, setFavorites] = useState<Recipe[]>(() => {
    try {
      const saved = localStorage.getItem("favoriteRecipes");
      const parsed = saved ? JSON.parse(saved) : [];

      // Convert old ID-only favorites into an empty collection.
      // The old format did not contain enough information
      // to display recipes independently of search results.
      if (parsed.length > 0 && typeof parsed[0] === "string") {
        return [];
      }

      return parsed;
    } catch {
      return [];
    }
  });

  const [showFavorites, setShowFavorites] = useState(false);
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

  useEffect(() => {
    localStorage.setItem(
      "customRecipes",
      JSON.stringify(customRecipes)
    );
  }, [customRecipes]);

  useEffect(() => {
    localStorage.setItem(
      "favoriteRecipes",
      JSON.stringify(favorites)
    );
  }, [favorites]);

  function showMessage(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  async function searchRecipes(query: string) {
    setIsLoading(true);
    setIsError(false);
    setShowFavorites(false);
    setMessage(`Searching for "${query}"...`);
    setRecipes([]);

    try {
      const response = await fetch(
        `${SEARCH_API_URL}${encodeURIComponent(query)}`
      );

      if (!response.ok) throw new Error("Network error");

      const data = await response.json();

      if (data.meals) {
        setRecipes(data.meals);
        setMessage("");
      } else {
        showMessage(`No recipes found for "${query}".`);
      }
    } catch {
      showMessage("Something went wrong. Please try again.", true);
    } finally {
      setIsLoading(false);
    }
  }

  async function getRandomRecipe() {
    setIsLoading(true);
    setIsError(false);
    setShowFavorites(false);
    setMessage("Fetching a random recipe...");
    setRecipes([]);

    try {
      const response = await fetch(RANDOM_API_URL);

      if (!response.ok) throw new Error("Network error");

      const data = await response.json();

      if (data.meals?.length > 0) {
        setRecipes(data.meals);
        setMessage("");
      } else {
        showMessage("Could not fetch a random recipe.", true);
      }
    } catch {
      showMessage(
        "Failed to fetch a random recipe. Check your connection.",
        true
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function getRecipeDetails(id: string) {
    setSelectedRecipe(null);
    setIsLoading(true);

    try {
      const response = await fetch(`${LOOKUP_API_URL}${id}`);

      if (!response.ok) throw new Error("Failed to fetch recipe.");

      const data = await response.json();

      if (data.meals?.length > 0) {
        setSelectedRecipe(data.meals[0]);
      }
    } catch {
      showMessage("Failed to load recipe details.", true);
    } finally {
      setIsLoading(false);
    }
  }

  function openRecipe(recipe: Recipe) {
    if (recipe.idMeal.startsWith("custom-")) {
      setSelectedRecipe(recipe);
    } else {
      getRecipeDetails(recipe.idMeal);
    }
  }

  function toggleFavorite(recipe: Recipe) {
    setFavorites((prev) =>
      prev.some(
        (favorite) => favorite.idMeal === recipe.idMeal
      )
        ? prev.filter(
            (favorite) => favorite.idMeal !== recipe.idMeal
          )
        : [...prev, recipe]
    );
  }

  function addIngredient() {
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
    setIngredients((prev) =>
      prev.map((ingredient, i) =>
        i === index
          ? { ...ingredient, [field]: value }
          : ingredient
      )
    );
  }

  function handleAddRecipe(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const recipe: Recipe = {
      idMeal: `custom-${Date.now()}`,
      strMeal: newRecipe.strMeal.trim(),
      strMealThumb: newRecipe.strMealThumb.trim(),
      strCategory: newRecipe.strCategory.trim(),
      strArea: newRecipe.strArea.trim(),
      strInstructions: newRecipe.strInstructions.trim(),
      strYoutube: newRecipe.strYoutube.trim(),
      strSource: newRecipe.strSource.trim(),
    };

    ingredients.forEach((ingredient, index) => {
      recipe[`strIngredient${index + 1}`] =
        ingredient.name.trim();

      recipe[`strMeasure${index + 1}`] =
        ingredient.measure.trim();
    });

    setCustomRecipes((prev) => [...prev, recipe]);

    setNewRecipe(emptyRecipe);
    setIngredients([{ name: "", measure: "" }]);
    setShowAddModal(false);

    showMessage("Your recipe was added successfully!");
  }

  function deleteCustomRecipe(id: string) {
    setCustomRecipes((prev) =>
      prev.filter((recipe) => recipe.idMeal !== id)
    );

    setFavorites((prev) =>
      prev.filter((favorite) => favorite.idMeal !== id)
    );

    setSelectedRecipe(null);
    showMessage("Recipe deleted.");
  }

  function closeAddModal() {
    setShowAddModal(false);
    setNewRecipe(emptyRecipe);
    setIngredients([{ name: "", measure: "" }]);
  }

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

  const allRecipes = [...customRecipes, ...recipes];

  const displayedRecipes = showFavorites
    ? favorites
    : allRecipes;

  return (
    <div className="recipe-finder-container">
      <h1>Recipe Finder</h1>

      <form
        className="search-box"
        onSubmit={(e) => {
          e.preventDefault();

          const query = searchInput.trim();

          if (query) {
            searchRecipes(query);
          } else {
            showMessage("Please enter a search term.", true);
          }
        }}
      >
        <input
          type="text"
          placeholder="Search for recipe"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        <button type="submit" disabled={isLoading}>
          Search
        </button>
      </form>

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
          className={`favorites-button ${
            showFavorites ? "active" : ""
          }`}
          onClick={() => {
            setShowFavorites((prev) => !prev);
            setMessage("");
          }}
        >
          ♥ Favorites ({favorites.length})
        </button>
      </div>

      {message && (
        <div
          className={`message ${isError ? "error" : ""} ${
            isLoading ? "loading" : ""
          }`}
        >
          {message}
        </div>
      )}

      {showFavorites && (
        <h2 className="favorites-heading">
          My Favorite Recipes
        </h2>
      )}

      {showFavorites && displayedRecipes.length === 0 && (
        <div className="message">
          You haven't added any favorites yet. Click the heart on a
          recipe to save it here!
        </div>
      )}

      <div className="results-grid">
        {displayedRecipes.map((recipe) => (
          <div className="recipe-item" key={recipe.idMeal}>
            <div
              className="recipe-card-image"
              onClick={() => openRecipe(recipe)}
            >
              {recipe.strMealThumb && (
                <img
                  src={recipe.strMealThumb}
                  alt={recipe.strMeal}
                  loading="lazy"
                />
              )}

              <button
                className={`favorite-heart ${
                  favorites.some(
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
                type="button"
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

      {/* Add Recipe Modal */}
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
                value={newRecipe.strMeal}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strMeal: e.target.value,
                  })
                }
                placeholder="Enter recipe name"
              />

              <label>Image URL</label>
              <input
                type="url"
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
                <div className="ingredient-input-row" key={index}>
                  <input
                    type="text"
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
              >
                + Add Ingredient
              </button>

              <label>Instructions *</label>
              <textarea
                required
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

              <label>YouTube URL</label>
              <input
                type="url"
                value={newRecipe.strYoutube}
                onChange={(e) =>
                  setNewRecipe({
                    ...newRecipe,
                    strYoutube: e.target.value,
                  })
                }
                placeholder="https://youtube.com/..."
              />

              <label>Original Source URL</label>
              <input
                type="url"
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

      {/* Recipe Details Modal */}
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
            >
              +
            </button>

            <div id="recipe-details-content">
              <h2>{selectedRecipe.strMeal}</h2>

              {selectedRecipe.strMealThumb && (
                <img
                  src={selectedRecipe.strMealThumb}
                  alt={selectedRecipe.strMeal}
                />
              )}

              {selectedRecipe.strCategory && (
                <h3>Category: {selectedRecipe.strCategory}</h3>
              )}

              {selectedRecipe.strArea && (
                <h3>Area: {selectedRecipe.strArea}</h3>
              )}

              <h3>Ingredients</h3>
              <ul>{displayIngredients(selectedRecipe)}</ul>

              <h3>Instructions</h3>
              <p style={{ whiteSpace: "pre-line" }}>
                {selectedRecipe.strInstructions ||
                  "Instructions not available."}
              </p>

              {selectedRecipe.strYoutube && (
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

              {selectedRecipe.strSource && (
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
                className={`modal-favorite-button ${
                  favorites.some(
                    (favorite) =>
                      favorite.idMeal === selectedRecipe.idMeal
                  )
                    ? "favorited"
                    : ""
                }`}
                onClick={() => toggleFavorite(selectedRecipe)}
              >
                {favorites.some(
                  (favorite) =>
                    favorite.idMeal === selectedRecipe.idMeal
                )
                  ? "♥ Remove from Favorites"
                  : "♡ Add to Favorites"}
              </button>

              <AddToGroceryButton recipe={selectedRecipe} />

              {selectedRecipe.idMeal.startsWith("custom-") && (
                <button
                  className="delete-recipe-button"
                  onClick={() =>
                    deleteCustomRecipe(selectedRecipe.idMeal)
                  }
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
