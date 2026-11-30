import { Fragment, useEffect, useMemo, useState } from 'react'
import type { ShoppingItem } from '../logic/shopping'
import { formatBuy, formatNeed } from '../logic/shopping'
import { groupByCategory } from '../logic/categories'
import { loadJSON, saveJSON } from '../logic/storage'
import { normalizeName, normalizeUnit } from '../logic/groceryList'
import { addToFridge } from '../logic/fridgeWrite'
import './GroceryList.css'

const CHECKED_KEY = 'nutriprep.grocery.checked'
const REMOVED_KEY = 'nutriprep.grocery.removed'

// Stable key for a grocery row — same rule the combining logic uses.
function itemKey(item: ShoppingItem): string {
  return `${normalizeName(item.name)}|${normalizeUnit(item.unit)}`
}

interface GroceryListProps {
  items: ShoppingItem[]
  onClearList: () => void
}

export function GroceryList({ items, onClearList }: GroceryListProps) {
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(loadJSON<string[]>(CHECKED_KEY, [])),
  )
  const [removed, setRemoved] = useState<Set<string>>(
    () => new Set(loadJSON<string[]>(REMOVED_KEY, [])),
  )

  useEffect(() => {
    saveJSON(CHECKED_KEY, [...checked])
  }, [checked])
  useEffect(() => {
    saveJSON(REMOVED_KEY, [...removed])
  }, [removed])

  const visibleItems = useMemo(
    () => items.filter((item) => !removed.has(itemKey(item))),
    [items, removed],
  )
  const groups = useMemo(() => groupByCategory(visibleItems), [visibleItems])

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Restock: everything is needed again — clear checks and bring back deletions.
  const handleRestock = () => {
    setChecked(new Set())
    setRemoved(new Set())
  }
  // Delete picked: the checked items have been collected, so stock them into
  // the fridge, then drop them from the list.
  const handleDelete = () => {
    const collected = visibleItems.filter((item) => checked.has(itemKey(item)))
    addToFridge(collected)
    setRemoved((prev) => new Set([...prev, ...checked]))
    setChecked(new Set())
  }
  // Clear: empty the whole list and reset.
  const handleClear = () => {
    setChecked(new Set())
    setRemoved(new Set())
    onClearList()
  }

  const collectedCount = visibleItems.filter((item) =>
    checked.has(itemKey(item)),
  ).length

  return (
    <div className="grocery-screen">
      <header className="grocery-header">
        <h1>Grocery List</h1>
      </header>

      <div className="week-plan-note">
        <strong>Week plan</strong> — syncing with your calendar soon
      </div>

      <section className="list-card">
        {visibleItems.length === 0 ? (
          <div className="grocery-empty">
            <p>Your list is empty!</p>
            <span>Add recipes from the Recipe Finder and they’ll show up here.</span>
          </div>
        ) : (
          <>
            <div className="list-toolbar">
              <span className="collected-pill">
                {collectedCount} of {visibleItems.length} collected
              </span>
              <div className="toolbar-actions">
                <button
                  type="button"
                  className="pill-btn"
                  onClick={handleRestock}
                >
                  Restock
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={handleDelete}
                  disabled={checked.size === 0}
                  title="Add the collected items to your fridge and remove them from the list"
                >
                  Delete picked
                </button>
                <button
                  type="button"
                  className="pill-btn danger"
                  onClick={handleClear}
                >
                  Clear all
                </button>
              </div>
            </div>

            {groups.map((group) => (
              <Fragment key={group.category}>
                <div className="category-row">{group.category}</div>
                <ul className="list">
                  {group.items.map((item) => {
                    const key = itemKey(item)
                    const isChecked = checked.has(key)
                    return (
                      <li
                        key={key}
                        className={isChecked ? 'row checked' : 'row'}
                      >
                        <label className="row-check">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggle(key)}
                            aria-label={`Mark ${item.name} as collected`}
                          />
                          <span className="checkmark" aria-hidden="true" />
                        </label>
                        <span className="col-name">{item.name}</span>
                        <span className="col-qty">{formatBuy(item)}</span>
                        {formatNeed(item) !== formatBuy(item) && (
                          <span className="col-need">
                            needs {formatNeed(item)}
                          </span>
                        )}
                        {item.recipes && item.recipes.length > 0 && (
                          <span className="col-recipes">
                            for {item.recipes.join(', ')}
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </Fragment>
            ))}
          </>
        )}
      </section>
    </div>
  )
}
