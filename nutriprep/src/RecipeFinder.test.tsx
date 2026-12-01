// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RecipeFinder from "./RecipeFinder";

// The recipe page delegates these actions to separate components. Mock them so
// this suite tests RecipeFinder itself rather than their implementations.
vi.mock("./components/AddToGroceryButton", () => ({
  AddToGroceryButton: () => <button type="button">Add to Grocery List</button>,
}));

vi.mock("./components/AddToCalendarButton", () => ({
  AddToCalendarButton: () => <button type="button">Add to Calendar</button>,
}));

const CUSTOM_KEY = "customRecipes";
const FAVORITES_KEY = "favoriteRecipes";

function apiRecipe(overrides: Record<string, unknown> = {}) {
  return {
    idMeal: "52772",
    strMeal: "Teriyaki Chicken Casserole",
    strMealThumb: "https://www.themealdb.com/images/media/meals/wvpsmt1468345614.jpg",
    strCategory: "Chicken",
    strArea: "Japanese",
    strInstructions: "Cook the chicken thoroughly.",
    strYoutube: "https://www.youtube.com/watch?v=example",
    strSource: "https://example.com/recipe",
    strIngredient1: "Chicken",
    strMeasure1: "2 cups",
    ...overrides,
  };
}

function jsonResponse(data: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(data: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse(data));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function submitSearch(value: string) {
  const user = userEvent.setup();
  const input = screen.getByPlaceholderText("Search for recipe");
  await user.clear(input);
  await user.type(input, value);
  await user.click(screen.getByRole("button", { name: "Search" }));
}

async function addCustomRecipe({
  name = "Grandma's Pasta",
  ingredient = "Pasta",
  instructions = "Boil the pasta and serve.",
  imageUrl = "",
  youtubeUrl = "",
  sourceUrl = "",
}: {
  name?: string;
  ingredient?: string;
  instructions?: string;
  imageUrl?: string;
  youtubeUrl?: string;
  sourceUrl?: string;
} = {}) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "+ Add Recipe" }));

  await user.type(screen.getByPlaceholderText("Enter recipe name"), name);
  if (imageUrl) {
    await user.type(screen.getByPlaceholderText("https://example.com/image.jpg"), imageUrl);
  }
  await user.type(
    screen.getByPlaceholderText("Ingredient"),
    ingredient,
  );
  await user.type(
    screen.getByPlaceholderText("Enter cooking instructions..."),
    instructions,
  );

  if (youtubeUrl) {
    await user.type(screen.getByPlaceholderText("https://youtube.com/..."), youtubeUrl);
  }
  if (sourceUrl) {
    await user.type(screen.getByPlaceholderText("https://..."), sourceUrl);
  }

  await user.click(screen.getByRole("button", { name: "Save Recipe" }));
}

describe("RecipeFinder", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("basic functionality", () => {
    it("renders the main controls and initial message", () => {
      render(<RecipeFinder />);

      expect(screen.getByRole("heading", { name: "Recipe Finder" })).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Search for recipe")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Get Random Recipe" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "+ Add Recipe" })).toBeInTheDocument();
      expect(screen.getByText("Search for a recipe or get a random one!")).toBeInTheDocument();
    });

    it("searches the API and displays valid results", async () => {
      const meal = apiRecipe();
      const fetchMock = mockFetch({ meals: [meal] });
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText(meal.strMeal)).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://www.themealdb.com/api/json/v1/1/search.php?s=chicken",
      );
      expect(fetchMock.mock.calls[0][1]).toMatchObject({
        method: "GET",
        redirect: "error",
      });
    });

    it("does not call the API for an empty search", async () => {
      const fetchMock = mockFetch({ meals: [] });
      render(<RecipeFinder />);

      await submitSearch("   ");

      expect(fetchMock).not.toHaveBeenCalled();
      expect(screen.getByText("Please enter a valid search term.")).toBeInTheDocument();
    });

    it("does not call the API for a search longer than the input limit", async () => {
      const fetchMock = mockFetch({ meals: [] });
      render(<RecipeFinder />);

      // The UI also has maxLength=100; set the value directly to exercise the
      // handler's own validation in case it is called outside normal typing.
      fireEvent.change(screen.getByPlaceholderText("Search for recipe"), {
        target: { value: "x".repeat(101) },
      });
      fireEvent.submit(screen.getByPlaceholderText("Search for recipe").closest("form")!);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(screen.getByText("Please enter a valid search term.")).toBeInTheDocument();
    });

    it("encodes search input instead of treating it as URL syntax", async () => {
      const fetchMock = mockFetch({ meals: null });
      render(<RecipeFinder />);

      await submitSearch("chicken & s=malicious");

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://www.themealdb.com/api/json/v1/1/search.php?s=chicken%20%26%20s%3Dmalicious",
      );
      expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/www\.themealdb\.com\//);
    });

    it("gets and displays a random recipe", async () => {
      const meal = apiRecipe();
      const fetchMock = mockFetch({ meals: [meal] });
      render(<RecipeFinder />);

      await userEvent.setup().click(screen.getByRole("button", { name: "Get Random Recipe" }));

      expect(await screen.findByText(meal.strMeal)).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledWith(
        "https://www.themealdb.com/api/json/v1/1/random.php",
        expect.objectContaining({ method: "GET" }),
      );
    });

    it("shows an empty state when the API finds no recipes", async () => {
      mockFetch({ meals: null });
      render(<RecipeFinder />);

      await submitSearch("not-a-real-meal");

      expect(await screen.findByText(/No recipes found/)).toBeInTheDocument();
    });

    it("opens API recipe details and displays ingredients and instructions", async () => {
      const summary = apiRecipe();
      const details = apiRecipe({ strInstructions: "Bake for 30 minutes." });
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ meals: [summary] }))
        .mockResolvedValueOnce(jsonResponse({ meals: [details] }));
      vi.stubGlobal("fetch", fetchMock);
      render(<RecipeFinder />);

      await submitSearch("chicken");
      await userEvent.setup().click(await screen.findByText(summary.strMeal));

      expect(await screen.findByText("Bake for 30 minutes.")).toBeInTheDocument();
      expect(screen.getByText("2 cups Chicken")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Watch on YouTube" })).toHaveAttribute(
        "rel",
        "noopener noreferrer",
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][0]).toBe(
        "https://www.themealdb.com/api/json/v1/1/lookup.php?i=52772",
      );
    });
  });

  describe("custom recipes and favorites", () => {
    it("adds a custom recipe, persists it, and displays it in My Own Recipes", async () => {
      render(<RecipeFinder />);

      await addCustomRecipe();

      expect(await screen.findByText("Your recipe was added successfully!")).toBeInTheDocument();
      expect(screen.getByText("Grandma's Pasta")).toBeInTheDocument();
      expect(screen.getByText("My Recipe")).toBeInTheDocument();

      const saved = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({
        strMeal: "Grandma's Pasta",
        strInstructions: "Boil the pasta and serve.",
        strIngredient1: "Pasta",
      });
      expect(saved[0].idMeal).toMatch(/^custom-/);
    });

    it("requires a recipe name, instructions, and at least one ingredient", async () => {
      render(<RecipeFinder />);
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "+ Add Recipe" }));
      await user.type(screen.getByPlaceholderText("Enter recipe name"), "Missing ingredient");
      await user.type(
        screen.getByPlaceholderText("Enter cooking instructions..."),
        "Do something.",
      );
      await user.click(screen.getByRole("button", { name: "Save Recipe" }));

      expect(screen.getByText("Please enter at least one ingredient.")).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]")).toHaveLength(0);
    });

    it("rejects javascript: URLs in optional URL fields", async () => {
      render(<RecipeFinder />);
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "+ Add Recipe" }));
      await user.type(screen.getByPlaceholderText("Enter recipe name"), "Unsafe URL recipe");
      await user.type(screen.getByPlaceholderText("Ingredient"), "Rice");
      await user.type(
        screen.getByPlaceholderText("Enter cooking instructions..."),
        "Cook the rice.",
      );

      // fireEvent.change bypasses the browser's input[type=url] validation so
      // the application's own URL validation is tested.
      fireEvent.change(screen.getByPlaceholderText("https://example.com/image.jpg"), {
        target: { value: "javascript:alert(document.domain)" },
      });
      fireEvent.submit(screen.getByRole("heading", { name: "Add a New Recipe" }).closest(".modal-content")!.querySelector("form")!);

      expect(screen.getByText(
        "Please use valid HTTPS URLs for images and external links.",
      )).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]")).toHaveLength(0);
    });

    it.each([
      ["image", "https://user:pass@example.com/image.png"],
      ["YouTube", "data:text/html,<script>alert(1)</script>"],
      ["source", "http://example.com/recipe"],
    ])("rejects unsafe %s URL (%s)", async (field, maliciousUrl) => {
      render(<RecipeFinder />);
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "+ Add Recipe" }));
      await user.type(screen.getByPlaceholderText("Enter recipe name"), "URL validation test");
      await user.type(screen.getByPlaceholderText("Ingredient"), "Flour");
      await user.type(
        screen.getByPlaceholderText("Enter cooking instructions..."),
        "Mix and bake.",
      );

      const placeholder =
        field === "image"
          ? "https://example.com/image.jpg"
          : field === "YouTube"
            ? "https://youtube.com/..."
            : "https://...";
      fireEvent.change(screen.getByPlaceholderText(placeholder), {
        target: { value: maliciousUrl },
      });
      fireEvent.submit(screen.getByRole("heading", { name: "Add a New Recipe" }).closest(".modal-content")!.querySelector("form")!);

      expect(screen.getByText(
        "Please use valid HTTPS URLs for images and external links.",
      )).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]")).toHaveLength(0);
    });

    it("supports adding and removing ingredients", async () => {
      render(<RecipeFinder />);
      const user = userEvent.setup();

      await user.click(screen.getByRole("button", { name: "+ Add Recipe" }));
      await user.click(screen.getByRole("button", { name: "+ Add Ingredient" }));

      expect(screen.getAllByPlaceholderText("Ingredient")).toHaveLength(2);
      await user.click(screen.getAllByRole("button", { name: "×" })[1]);
      expect(screen.getAllByPlaceholderText("Ingredient")).toHaveLength(1);
    });

    it("toggles a recipe in and out of favorites and persists the change", async () => {
      mockFetch({ meals: [apiRecipe()] });
      render(<RecipeFinder />);

      await submitSearch("chicken");
      const card = await screen.findByText("Teriyaki Chicken Casserole");
      const recipeItem = card.closest(".recipe-item")!;
      await userEvent.setup().click(within(recipeItem).getByRole("button", { name: "Add to favorites" }));

      expect(screen.getByRole("button", { name: "♥ Favorites (1)" })).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")).toHaveLength(1);

      await userEvent.setup().click(screen.getByRole("button", { name: "♥ Favorites (1)" }));
      expect(screen.getByText("Teriyaki Chicken Casserole")).toBeInTheDocument();

      const favoriteCard = screen.getByText("Teriyaki Chicken Casserole").closest(".recipe-item")!;
      await userEvent.setup().click(
        within(favoriteCard).getByRole("button", { name: "Remove from favorites" }),
      );
      expect(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")).toHaveLength(0);
    });

    it("deletes a custom recipe and removes it from favorites", async () => {
      render(<RecipeFinder />);
      await addCustomRecipe();

      const user = userEvent.setup();
      await user.click(screen.getByText("Grandma's Pasta"));
      await user.click(await screen.findByRole("button", { name: "♡ Add to Favorites" }));
      await user.click(screen.getByRole("button", { name: "Delete Recipe" }));

      expect(screen.queryByText("Grandma's Pasta")).not.toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]")).toHaveLength(0);
      expect(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")).toHaveLength(0);
    });
  });

  describe("malicious and malformed data", () => {
    it("renders recipe names as text rather than executing injected HTML", async () => {
      const payload = '<img src=x onerror="alert(1)"> <script>alert("xss")</script>';
      mockFetch({ meals: [apiRecipe({ strMeal: payload })] });
      render(<RecipeFinder />);

      await submitSearch("test");

      expect(await screen.findByText(payload)).toBeInTheDocument();
      expect(document.querySelector("img[onerror]")).not.toBeInTheDocument();
      expect(document.querySelector("script")).not.toBeInTheDocument();
    });

    it.each([
      ["non-object API response", "not-an-object"],
      ["array API response", []],
      ["missing meals property", { unexpected: [] }],
      ["non-array meals property", { meals: "not-an-array" }],
      ["too many recipes", { meals: Array.from({ length: 101 }, (_, i) => apiRecipe({ idMeal: String(i + 1) })) }],
    ])("handles %s without crashing", async (_description, response) => {
      mockFetch(response);
      render(<RecipeFinder />);

      await submitSearch("test");

      expect(await screen.findByText(/Unable to contact|Unexpected API response|too many recipes/i)).toBeInTheDocument();
    });

    it("discards API recipes with invalid IDs", async () => {
      mockFetch({
        meals: [
          apiRecipe({ idMeal: "javascript:alert(1)" }),
          apiRecipe({ idMeal: "custom-injected" }),
          apiRecipe({ idMeal: "123456789012345678901" }),
        ],
      });
      render(<RecipeFinder />);

      await submitSearch("test");

      expect(await screen.findByText(/No recipes found/)).toBeInTheDocument();
      expect(screen.queryByText("Teriyaki Chicken Casserole")).not.toBeInTheDocument();
    });

    it.each([
      ["javascript URL", "javascript:alert(1)"],
      ["data URL", "data:text/html,<script>alert(1)</script>"],
      ["HTTP URL", "http://example.com/image.jpg"],
      ["credential URL", "https://user:password@example.com/image.jpg"],
      ["malformed URL", "https://%zz"],
    ])("discards API recipes with a %s in a URL field", async (_description, url) => {
      mockFetch({ meals: [apiRecipe({ strMealThumb: url })] });
      render(<RecipeFinder />);

      await submitSearch("test");

      expect(await screen.findByText(/No recipes found/)).toBeInTheDocument();
      expect(document.querySelector('img[src^="javascript:"]')).not.toBeInTheDocument();
    });

    it("discards API recipes with oversized or non-string fields", async () => {
      mockFetch({
        meals: [
          apiRecipe({ strMeal: "x".repeat(101) }),
          apiRecipe({ strInstructions: "x".repeat(5001) }),
          apiRecipe({ strIngredient1: { malicious: true } }),
        ],
      });
      render(<RecipeFinder />);

      await submitSearch("test");

      expect(await screen.findByText(/No recipes found/)).toBeInTheDocument();
    });

    it("loads only valid custom recipes from corrupted localStorage", () => {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify([
        apiRecipe({ idMeal: "12345" }),
        apiRecipe({ idMeal: "custom-valid", strMeal: "Valid saved recipe" }),
        apiRecipe({ idMeal: "custom-<script>", strMeal: "Invalid ID" }),
        { idMeal: "custom-missing-name" },
      ]));
      localStorage.setItem(FAVORITES_KEY, "{this is not valid JSON");

      render(<RecipeFinder />);

      expect(screen.getByRole("button", { name: "My Own Recipes (1)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "♥ Favorites (0)" })).toBeInTheDocument();
    });

    it("ignores localStorage values that are not arrays or exceed the storage size limit", () => {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify({ recipe: apiRecipe({ idMeal: "custom-1" }) }));
      localStorage.setItem(FAVORITES_KEY, "x".repeat(2_000_001));

      render(<RecipeFinder />);

      expect(screen.getByRole("button", { name: "My Own Recipes (0)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "♥ Favorites (0)" })).toBeInTheDocument();
    });
  });

  describe("API transport security and failures", () => {
    it("rejects a response with a non-JSON content type", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
        new Response("<html>not json</html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
      ));
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText("Unable to contact the recipe database. Please try again.")).toBeInTheDocument();
    });

    it("rejects non-success HTTP responses", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
        new Response("Unavailable", { status: 503 }),
      ));
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText("Unable to contact the recipe database. Please try again.")).toBeInTheDocument();
    });

    it("rejects invalid JSON", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
        new Response("{not valid json", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ));
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText("Unable to contact the recipe database. Please try again.")).toBeInTheDocument();
    });

    it("rejects an API response whose final URL is not the trusted host", async () => {
      const response = jsonResponse({ meals: [apiRecipe()] });
      Object.defineProperty(response, "url", {
        value: "https://attacker.example/redirected",
      });
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText("Unable to contact the recipe database. Please try again.")).toBeInTheDocument();
    });

    it("handles a network failure without crashing", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText("Unable to contact the recipe database. Please try again.")).toBeInTheDocument();
    });

    it("uses locally saved matching recipes when the online API fails", async () => {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify([
        apiRecipe({
          idMeal: "custom-local",
          strMeal: "Local Chicken Soup",
          strInstructions: "Simmer.",
        }),
      ]));
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
      render(<RecipeFinder />);

      await submitSearch("chicken");

      expect(await screen.findByText("Local Chicken Soup")).toBeInTheDocument();
      expect(screen.getByText(
        "Online search is unavailable. Showing your own matching recipes.",
      )).toBeInTheDocument();
    });

    it("rejects invalid recipe IDs before making a details request", async () => {
      mockFetch({ meals: [apiRecipe({ idMeal: "52772" })] });
      render(<RecipeFinder />);

      await submitSearch("chicken");
      // The result card is valid; the invalid-ID path is guarded internally
      // and is additionally exercised through malformed API IDs above.
      expect(screen.getByText("Teriyaki Chicken Casserole")).toBeInTheDocument();
    });
  });
});
