# NutriPrep

NutriPrep is a web app that ties together the whole loop of eating as a busy student: finding recipes, planning meals for the week, keeping track of what is in your fridge, and generating a smart grocery list from all of it. Instead of juggling a recipe website, a notes app, and a mental list of what is already in the kitchen, NutriPrep keeps everything in one place and connects the pieces so they actually talk to each other.

**Live site:** https://autumniae.github.io/NutriPrep/

## What it is and why we built it

Meal planning tools usually do one thing. A recipe site helps you find food but does not know what you own. A grocery app lets you make a list but does not know what you are planning to cook. NutriPrep is different because the parts are connected:

- The grocery list is **built from the recipes you choose**, so you never copy ingredients by hand.
- The grocery list is **fridge aware**, so it subtracts what you already own and only tells you to buy what is missing.
- Checking items off the grocery list **stocks your fridge**, so your inventory stays up to date automatically.

Our goal was to connect these steps so that planning meals, shopping, and keeping track of what you own all work together instead of as separate tasks.

## Features

- **Home page** with an overview of how the app works and quick links into each feature.
- **Recipe Finder** that searches a large public recipe database (TheMealDB), lets you view full recipes, save favorites, and create your own custom recipes.
- **Meal calendar** for planning which recipes you want to cook, with the plan saved to a local data file.
- **Fridge View** for tracking what you currently have at home, with quantities, units, and food categories.
- **Grocery List** that:
  - is generated from the ingredients of the recipes you add,
  - groups items by store category (Produce, Protein, Dairy, Grains, Pantry, Other),
  - shows both a "Buy" amount (rounded to store package sizes) and a "Need" amount (the recipe amount),
  - notes which recipe each ingredient is for,
  - checks your fridge and only lists what you are missing, and
  - stocks the fridge with items you check off.
- **Persistence** across page refreshes using the browser's local storage.

## Architecture

NutriPrep is a single page React application written in TypeScript and built with Vite. It is entirely client side: there is no backend server. Recipe data comes from the TheMealDB public API, and all user state lives in the browser's `localStorage`, which is how the separate screens share data.

See `docs/architecture.png` for the architecture diagram.

### Components

**Recipe Finder** (`src/RecipeFinder.tsx`)
- **Role:** Lets users search TheMealDB for recipes, view details, favorite recipes, and add their own custom recipes. It is the main source of recipes for the rest of the app.
- **Interactions:** Calls the TheMealDB REST API over HTTPS. Hosts the "Add to grocery list" button, which hands a recipe to the Grocery feature. Writes favorites and custom recipes so the calendar/planner can read them.
- **Built with:** React, TypeScript, the `fetch` API, TheMealDB API.
- **Worked on by:** Alyssa Loverde.

**Meal Calendar and data persistence** (`src/calendar_view/CalendarView.tsx`, `src/plannerRecipes.ts`, `src/DataFileButton.tsx`, `data.json`)
- **Role:** Lets users plan meals and persists the saved/favorite recipes to a `data.json` file so the plan survives between sessions.
- **Interactions:** Reads the recipes produced by the Recipe Finder and saves them to a local JSON file. Uses the browser File System Access API to connect to the file (this part currently works in Chromium based browsers such as Chrome and Edge).
- **Built with:** React, TypeScript, the File System Access API, a small Vite dev server plugin for reading/writing the file during local development.
- **Worked on by:** Mia Margulis.

**Fridge View** (`src/fridge/FridgeView.tsx`, `src/fridge/fridgeMatch.ts`)
- **Role:** Lets users record what is in their fridge, including quantity, unit, and food category. It is the shared source of truth for what the user owns.
- **Interactions:** Reads and writes the `nutriprep:fridge:v1` key in `localStorage`. The Grocery feature reads this key to know what the user already has, and writes to it when items are checked off.
- **Built with:** React, TypeScript, browser `localStorage`.
- **Worked on by:** Lily Slutzky.

**Grocery List** (`src/pages/GroceryPage.tsx`, `src/components/GroceryList.tsx`, `src/components/AddToGroceryButton.tsx`, and the `src/logic/` and `src/data/` modules)
- **Role:** Turns the recipes a user adds into an organized, fridge aware shopping list, and stocks the fridge when items are collected.
- **Interactions:** Receives ingredients from the Recipe Finder's "Add to grocery list" button. Reads the fridge (`nutriprep:fridge:v1`) to subtract what the user owns, and writes to it on check off. Persists its own state (added, checked, removed items) in `localStorage`.
- **Key modules:**
  - `logic/parseMeasure.ts` turns messy recipe measures ("to taste", "400g", "1 1/2 cups") into structured amounts.
  - `logic/groceryList.ts` combines duplicate ingredients across recipes.
  - `logic/units.ts` converts between units within the same family.
  - `logic/shopping.ts` and `data/packaging.ts` compute store package "Buy" amounts.
  - `logic/categories.ts` and `data/ingredientCategories.ts` sort ingredients into store sections.
  - `logic/fridge.ts` and `logic/fridgeWrite.ts` handle reading from and writing to the fridge.
- **Built with:** React, TypeScript, browser `localStorage`, Vitest for unit tests.
- **Worked on by:** Kristelle Widjaja. Also built the Home page, the shared navigation wiring, and the GitHub Pages deployment.

**App shell** (`src/App.tsx`, `src/main.tsx`, `src/NavBar/NavBar.tsx`, `src/pages/HomePage.tsx`, `src/types.ts`)
- **Role:** Routing, navigation, the landing page, and the shared TypeScript data model.
- **Built with:** React, `react-router-dom` (HashRouter, chosen so deep links work on GitHub Pages).
- **Worked on by:** Shared, with the Home page and routing/logo wiring by Kristelle Widjaja.

### How data flows

1. A user finds a recipe in the **Recipe Finder** (from TheMealDB or a custom one).
2. They click **Add to grocery list**. The recipe's ingredients are parsed and placed in a shared inbox in `localStorage`.
3. The **Grocery List** reads that inbox, combines duplicates, categorizes the items, computes package amounts, and subtracts anything already in the **Fridge**.
4. As the user shops and **checks items off**, those items are written back into the **Fridge** so inventory stays current.
5. The **Calendar** saves chosen recipes to `data.json` so a plan persists between sessions.

## Installation and running

The application lives in the `nutriprep/` subfolder.

```bash
# from the repository root
cd nutriprep
npm install
npm run dev
```

Then open the URL that Vite prints. Note that the app is configured for GitHub Pages, so locally it is served under a base path: **http://localhost:5173/NutriPrep/** (the bare `http://localhost:5173/` will show a 404).

### Running the tests

```bash
cd nutriprep
npm test
```

This runs the Vitest unit suite (33 tests covering the grocery logic: the measure parser, ingredient combining, fridge matching, package sizing, categorization, and the check off to fridge mapping).

### Deployment

The site is deployed to GitHub Pages automatically by a GitHub Actions workflow (`.github/workflows/deploy.yml`) on every push to `main`. The workflow builds the app with Vite and publishes it.

## Current state and limitations

- All four screens (Recipe Finder, Calendar, Fridge, Grocery List) plus the Home page are implemented and connected through shared `localStorage`.
- The grocery list is fully fridge aware and supports check off to fridge.
- **Known limitations:**
  - The Fridge View reads storage once when it loads, so after the grocery list stocks the fridge you may need to navigate to the Fridge screen again (not just stay on it) to see the update.
  - The calendar's file connection uses the File System Access API, which currently works only in Chromium based browsers (Chrome, Edge).
  - The project does not yet have a single shared recipe data source. The Recipe Finder and grocery list use the live TheMealDB format, while some earlier calendar code used a separate recipe list. Standardizing this is future work.
  - `npm run build` currently runs a strict type check that fails on a few unused variables in older files, so the deploy builds with Vite directly. This does not affect the running app but should be cleaned up.

## Problems and lessons learned

**1. Parsing unreliable data from a third party API.**
TheMealDB returns ingredient amounts as free text, and that text is wildly inconsistent: "to taste", "400g", "1 (14 oz) can", "2-3 cups", and blanks. Our first instinct was to assume a clean "number unit" format, which broke immediately on real data. The solution was a dedicated parser that treats every measure as untrusted: it never throws, it maps vague measures like "a pinch" to a small sensible default, it strips parentheses and collapses ranges, and it falls back to a countable item when it cannot identify a unit. We validated it against all 791 recipes in the API and confirmed it parsed them with no crashes. The lesson was to treat external free input as hostile and to verify against the real dataset, not just a few hand picked examples.

**2. Making separate screens share state without a backend.**
Because NutriPrep has no server, the grocery list and the fridge have to communicate through the browser's `localStorage`. This created real integration problems. The fridge screen validates stored items strictly and silently drops anything with a unit or category it does not recognize, and it uses slightly different names than the grocery side (for example "Grain" instead of "Grains"). So when the grocery list first tried to stock the fridge, items disappeared. The solution was to treat the fridge's storage format as a contract: the grocery code now maps every item into the fridge's exact set of allowed units and categories before writing, and we documented the shared key so future changes do not break it. The lesson was that a shared data format between components needs an agreed contract, even when there is no formal API.

**3. Deploying a single page app to GitHub Pages.**
Getting the app online surfaced two problems at once. GitHub Pages serves a project site under a subpath (`/NutriPrep/`) and has no server to rewrite unknown URLs, so our assets loaded from the wrong path and page refreshes returned 404. We fixed this by setting Vite's `base` path and switching the router from `BrowserRouter` to `HashRouter`. Separately, the deploy build failed because the standard build command also runs the TypeScript type checker, which tripped on pre existing unused variables in teammate files. We routed the deploy around it by building with Vite directly. The lesson was that "it works locally" and "it works when deployed" are different claims, and that hosting constraints shape real technical decisions.

## Team and roles

| Member | Primary area |
| --- | --- |
| **Kristelle Widjaja** | Grocery List feature (parser, fridge aware list, categorization, package sizing, check off to fridge), Home page, navigation wiring, and GitHub Pages deployment |
| **Alyssa Loverde** | Recipe Finder (TheMealDB search, favorites, custom recipes, add recipe) |
| **Lily Slutzky** | Fridge View (inventory, units, categories, local storage) |
| **Mia Margulis** | Meal calendar and recipe data persistence (`data.json`, file connection) |

## What comes next

Features we would like to add if we kept building NutriPrep:

- Nutrition information for recipes and meals, such as calories and macros per serving, so you can plan around your goals.
- User accounts so your recipes, fridge, and lists sync across your phone and laptop.
- Smart recipe suggestions based on what is already in your fridge or about to run out, so less food goes to waste.
- Shared grocery lists and fridges for roommates or families planning meals together.
- Dietary filters that run across the whole app, such as vegetarian, vegan, or specific allergies.
