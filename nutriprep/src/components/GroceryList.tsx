import { Fragment, useMemo, useState } from 'react'
import type { Recipe } from '../types'
import type { ShoppingItem } from '../logic/shopping'
import { formatBuy, formatNeed } from '../logic/shopping'
import { groupByCategory } from '../logic/categories'
import { normalizeName, normalizeUnit } from '../logic/groceryList'
import './GroceryList.css'

// Stable key for a grocery row — same rule the combining logic uses.
function itemKey(item: ShoppingItem): string {
  return `${normalizeName(item.name)}|${normalizeUnit(item.unit)}`
}

interface GroceryListProps {
  items: ShoppingItem[]
  // Full recipe catalog (from the shared recipe list) shown in "Add Recipe".
  recipes: Recipe[]
  // Recipes currently in the plan (servings > 0), for the "Week Plan" panel.
  plannedRecipes: Recipe[]
  // How many servings of each recipe id are in the plan.
  servings: Record<string, number>
  onAddServing: (id: string) => void
  onDecrementServing: (id: string) => void
}

export function GroceryList({
  items,
  recipes,
  plannedRecipes,
  servings,
  onAddServing,
  onDecrementServing,
}: GroceryListProps) {
  // Which items are checked off (collected while shopping).
  const [checked, setChecked] = useState<Set<string>>(new Set())
  // Items the user has deleted from the list for this shopping trip.
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  // Recipe id awaiting an "add again?" confirmation (null = none open).
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  // Search text for the Add-Recipe panel.
  const [query, setQuery] = useState('')

  const visibleItems = useMemo(
    () => items.filter((item) => !removed.has(itemKey(item))),
    [items, removed],
  )

  // Group the visible items into store sections (Produce, Dairy, ...).
  const groups = useMemo(() => groupByCategory(visibleItems), [visibleItems])

  // Filter the shared recipe list by name or diet tag, same idea as the
  // calendar's recipe search.
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return recipes
    return recipes.filter(
      (recipe) =>
        recipe.name.toLowerCase().includes(q) ||
        recipe.dietaryTags.some((tag) => tag.toLowerCase().includes(q)),
    )
  }, [recipes, query])

  // Show a handful at a time so the panel stays compact; searching narrows it.
  const MAX_RESULTS = 8
  const shownResults = searchResults.slice(0, MAX_RESULTS)
  const hiddenCount = searchResults.length - shownResults.length

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Restock: everything is needed again — clear all check marks and bring back
  // any deleted rows. (Interpretation of the sketch — confirm with the team.)
  const handleRestock = () => {
    setChecked(new Set())
    setRemoved(new Set())
  }

  // Delete: drop the checked (collected) items from the list.
  const handleDelete = () => {
    setRemoved((prev) => new Set([...prev, ...checked]))
    setChecked(new Set())
  }

  // Plus button: add the first serving directly, but ask before adding another
  // serving of a recipe that's already in the plan.
  const handlePlus = (id: string) => {
    if ((servings[id] ?? 0) >= 1) {
      setConfirmingId(id)
    } else {
      onAddServing(id)
    }
  }

  const confirmAddAgain = () => {
    if (confirmingId) onAddServing(confirmingId)
    setConfirmingId(null)
  }

  const collectedCount = visibleItems.filter((item) =>
    checked.has(itemKey(item)),
  ).length

  return (
    <div className="grocery-screen">
      <header className="grocery-header">
        <h1>
          Grocery List <span className="subtitle">+ Week Plan</span>
        </h1>
      </header>

      <div className="grocery-body">
        <section className="list-panel" aria-label="Grocery list">
          <div className="list-head">
            <span className="col-check" aria-hidden="true" />
            <span className="col-name">Name</span>
            <span className="col-buy">Buy</span>
            <span className="col-need">Need</span>
          </div>

          {visibleItems.length === 0 ? (
            <p className="empty">
              No items yet — add a recipe to build your list.
            </p>
          ) : (
            <ul className="list">
              {groups.map((group) => (
                <Fragment key={group.category}>
                  <li className="category-row">{group.category}</li>
                  {group.items.map((item) => {
                    const key = itemKey(item)
                    const isChecked = checked.has(key)
                    return (
                      <li
                        key={key}
                        className={isChecked ? 'row checked' : 'row'}
                      >
                        <input
                          type="checkbox"
                          className="col-check"
                          checked={isChecked}
                          onChange={() => toggle(key)}
                          aria-label={`Mark ${item.name} as collected`}
                        />
                        <span className="col-name">{item.name}</span>
                        <span className="col-buy">{formatBuy(item)}</span>
                        <span className="col-need">{formatNeed(item)}</span>
                      </li>
                    )
                  })}
                </Fragment>
              ))}
            </ul>
          )}

          {visibleItems.length > 0 && (
            <p className="count">
              {collectedCount} of {visibleItems.length} collected
            </p>
          )}
        </section>

        <aside className="side-panel">
          <div className="actions">
            <button
              type="button"
              className="restock-btn"
              onClick={handleRestock}
            >
              Restock
            </button>
            <button
              type="button"
              className="delete-btn"
              onClick={handleDelete}
              disabled={checked.size === 0}
            >
              Delete
            </button>
          </div>

          <div className="recipes">
            <h2>Week Plan</h2>
            {plannedRecipes.length === 0 ? (
              <p className="empty">No recipes added yet.</p>
            ) : (
              <ul>
                {plannedRecipes.map((recipe) => {
                  const count = servings[recipe.id] ?? 0
                  return (
                    <li key={recipe.id} className="plan-row">
                      <span className="plan-name">{recipe.name}</span>
                      <div className="serving-stepper">
                        <button
                          type="button"
                          className="step-btn"
                          onClick={() => onDecrementServing(recipe.id)}
                          aria-label={`Fewer servings of ${recipe.name}`}
                        >
                          −
                        </button>
                        <span className="step-count">{count}</span>
                        <button
                          type="button"
                          className="step-btn"
                          onClick={() => onAddServing(recipe.id)}
                          aria-label={`More servings of ${recipe.name}`}
                        >
                          +
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="recipes">
            <h2>Add Recipe</h2>
            <input
              type="search"
              className="recipe-search"
              placeholder="Search recipes, e.g. vegan"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {searchResults.length === 0 ? (
              <p className="empty">No recipes match “{query}”.</p>
            ) : (
              <ul>
                {shownResults.map((recipe) => {
                  const count = servings[recipe.id] ?? 0
                  return (
                    <li key={recipe.id} className="add-row">
                      <span>
                        {recipe.name}
                        {count > 0 && <em className="servings"> ×{count}</em>}
                      </span>
                      <button
                        type="button"
                        className="recipe-action add"
                        onClick={() => handlePlus(recipe.id)}
                        aria-label={`Add ${recipe.name} to plan`}
                      >
                        +
                      </button>

                      {confirmingId === recipe.id && (
                        <div className="confirm-pop" role="dialog">
                          <p>
                            You already added {count} serving
                            {count > 1 ? 's' : ''} of {recipe.name}. Add another?
                          </p>
                          <div className="confirm-actions">
                            <button
                              type="button"
                              className="confirm-yes"
                              onClick={confirmAddAgain}
                            >
                              Add again
                            </button>
                            <button
                              type="button"
                              className="confirm-no"
                              onClick={() => setConfirmingId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {hiddenCount > 0 && (
              <p className="more-hint">
                +{hiddenCount} more — search to narrow
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
