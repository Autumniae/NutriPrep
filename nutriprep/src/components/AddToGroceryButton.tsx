import { useMemo, useState } from 'react'
import { parseRecipeIngredients } from '../logic/parseMeasure'
import { readFridge, planAgainstFridge } from '../logic/fridge'
import { appendAddedIngredients } from '../logic/groceryShared'
import type { Ingredient } from '../types'
import './AddToGroceryButton.css'

// Drop-in button for the Recipe Finder. Given a recipe (TheMealDB shape with
// strIngredient1..20 / strMeasure1..20), it parses the ingredients, checks them
// against the fridge, previews what will be bought vs. already owned, and on
// confirm adds the still-needed amounts to the shared grocery list.
interface Props {
  recipe: Record<string, string | undefined>
}

function amount(ing: Ingredient): string {
  const qty = Number(ing.quantity.toFixed(2))
  return ing.unit ? `${qty} ${ing.unit}` : `${qty}`
}

export function AddToGroceryButton({ recipe }: Props) {
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState(false)

  // Recompute the plan whenever the popup opens (picks up latest fridge).
  const plan = useMemo(() => {
    if (!open) return []
    const ingredients = parseRecipeIngredients(recipe)
    return planAgainstFridge(ingredients, readFridge())
  }, [open, recipe])

  const recipeName = recipe.strMeal?.trim() || 'Recipe'
  const toBuy = plan
    .filter((l) => l.buy)
    .map((l) => ({ ...(l.buy as Ingredient), source: recipeName }))
  const haveEnough = plan.filter((l) => l.status === 'have-enough')
  const flagged = plan.filter((l) => l.status === 'have-some')

  function openPreview() {
    setAdded(false)
    setOpen(true)
  }

  function confirmAdd() {
    appendAddedIngredients(toBuy)
    setAdded(true)
  }

  return (
    <>
      <button type="button" className="add-grocery-btn" onClick={openPreview}>
        🛒 Add to grocery list
      </button>

      {open && (
        <div className="atg-overlay" onClick={() => setOpen(false)}>
          <div
            className="atg-modal"
            role="dialog"
            aria-label="Add to grocery list preview"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="atg-close"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>

            {added ? (
              <div className="atg-done">
                <div className="atg-done-check">✓</div>
                <h3>Added to your grocery list!</h3>
                <p>
                  {toBuy.length} item{toBuy.length === 1 ? '' : 's'} added. Open
                  the Grocery List to see them.
                </p>
                <button
                  type="button"
                  className="atg-primary"
                  onClick={() => setOpen(false)}
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <h3>Add to grocery list</h3>

                {plan.length === 0 ? (
                  <p className="atg-empty">
                    This recipe has no readable ingredients.
                  </p>
                ) : (
                  <>
                    {toBuy.length > 0 && (
                      <section className="atg-section">
                        <h4>🛒 Buying ({toBuy.length})</h4>
                        <ul>
                          {plan
                            .filter((l) => l.buy)
                            .map((l) => (
                              <li key={l.name}>
                                <span className="atg-name">{l.name}</span>
                                <span className="atg-qty">
                                  {amount(l.buy as Ingredient)}
                                  {l.status === 'have-some' && (
                                    <em className="atg-flag">
                                      {' '}
                                      ⚠️ you have {l.owned?.quantity}{' '}
                                      {l.owned?.unit} — check
                                    </em>
                                  )}
                                </span>
                              </li>
                            ))}
                        </ul>
                      </section>
                    )}

                    {haveEnough.length > 0 && (
                      <section className="atg-section atg-have">
                        <h4>✓ Already in your fridge ({haveEnough.length})</h4>
                        <ul>
                          {haveEnough.map((l) => (
                            <li key={l.name}>
                              <span className="atg-name">{l.name}</span>
                              <span className="atg-qty">
                                have {l.owned?.quantity} {l.owned?.unit}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {flagged.length > 0 && (
                      <p className="atg-note">
                        ⚠️ Flagged items are in your fridge but in a different
                        unit, so we added the full amount — double-check before
                        shopping.
                      </p>
                    )}

                    <div className="atg-actions">
                      <button
                        type="button"
                        className="atg-primary"
                        onClick={confirmAdd}
                        disabled={toBuy.length === 0}
                      >
                        Add {toBuy.length} item
                        {toBuy.length === 1 ? '' : 's'}
                      </button>
                      <button
                        type="button"
                        className="atg-secondary"
                        onClick={() => setOpen(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
