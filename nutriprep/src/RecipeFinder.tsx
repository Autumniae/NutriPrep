
import { useState } from "react";
import "./RecipeFinder.css";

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

export default function RecipeFinder() {
  const [searchInput, setSearchInput] = useState("");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  const [message, setMessage] = useState(
    "Search for a recipe or get a random one!"
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);

  function showMessage(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  async function searchRecipes(query: string) {
    setIsLoading(true);
    setIsError(false);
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

  function closeModal() {
    setSelectedRecipe(null);
  }

  function displayIngredients(recipe: Recipe) {
    const ingredients = [];

    for (let i = 1; i <= 20; i++) {
      const ingredient = recipe[`strIngredient${i}`]?.trim();
      const measure = recipe[`strMeasure${i}`]?.trim();

      if (ingredient) {
        ingredients.push(
          <li key={i}>
            {measure ? `${measure} ` : ""}
            {ingredient}
          </li>
        );
      }
    }

    return ingredients;
  }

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
          placeholder="Search by name (eg. 'carrot')"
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

      <div className="results-grid">
        {recipes.map((recipe) => (
          <div
            className="recipe-item"
            key={recipe.idMeal}
            onClick={() => getRecipeDetails(recipe.idMeal)}
          >
            <img
              src={recipe.strMealThumb}
              alt={recipe.strMeal}
              loading="lazy"
            />
            <h3>{recipe.strMeal}</h3>
          </div>
        ))}
      </div>

      {selectedRecipe && (
        <div className="modal-container" onClick={closeModal}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close-btn"
              onClick={closeModal}
            >
              +
            </button>

            <div id="recipe-details-content">
              <h2>{selectedRecipe.strMeal}</h2>

              <img
                src={selectedRecipe.strMealThumb}
                alt={selectedRecipe.strMeal}
              />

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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
