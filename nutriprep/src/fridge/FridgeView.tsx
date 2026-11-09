import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "./FridgeView.css";

type FoodGroup = "Produce" | "Dairy" | "Protein" | "Grain"  | "Other";

type FridgeItem = {
  id: number;
  name: string;
  quantity: string;
  category: FoodGroup;
};

const FOOD_GROUPS: FoodGroup[] = [
  "Produce",
  "Dairy",
  "Protein",
  "Grain",
  "Other",
];

const INITIAL_ITEMS: FridgeItem[] = [
  { id: 1, name: "Avocados", quantity: "2 whole", category: "Produce" },
  { id: 2, name: "Greek yogurt", quantity: "1 tub", category: "Dairy" },
  { id: 3, name: "Eggs", quantity: "2 dozen", category: "Protein" },
  { id: 4, name: "Baby spinach", quantity: "5 oz", category: "Produce" },
];

const STORAGE_KEY = "nutriprep:fridge:v1";

type StoredFridgeState = {
  items: FridgeItem[];
  selectedIds: number[];
  groceryItemCount: number;
};

function isFridgeItem(value: unknown): value is FridgeItem {
  if (!value || typeof value !== "object") return false;

  const item = value as Partial<FridgeItem>;
  return (
    typeof item.id === "number" &&
    typeof item.name === "string" &&
    typeof item.quantity === "string" &&
    typeof item.category === "string" &&
    FOOD_GROUPS.includes(item.category as FoodGroup)
  );
}

function loadStoredFridgeState(): StoredFridgeState {
  const fallback = { items: INITIAL_ITEMS, selectedIds: [], groceryItemCount: 0 };
  if (typeof window === "undefined") return fallback;

  try {
    const savedState = window.localStorage.getItem(STORAGE_KEY);
    if (!savedState) return fallback;

    const parsedState = JSON.parse(savedState) as Partial<StoredFridgeState>;
    const items = Array.isArray(parsedState.items)
      ? parsedState.items.filter(isFridgeItem)
      : fallback.items;
    const validItemIds = new Set(items.map((item) => item.id));
    const selectedIds = Array.isArray(parsedState.selectedIds)
      ? parsedState.selectedIds.filter(
        (id): id is number => typeof id === "number" && validItemIds.has(id),
      )
      : [];
    const groceryItemCount =
      typeof parsedState.groceryItemCount === "number" && parsedState.groceryItemCount >= 0
        ? parsedState.groceryItemCount
        : 0;

    return { items, selectedIds, groceryItemCount };
  } catch {
    return fallback;
  }
}

function parseQuantity(quantity: string): { amount: number; unit: string } | null {
  const match = quantity.trim().match(/^(\d+(?:\.\d+)?|\d*\s*[¼½¾])(\s+.*)?$/);
  if (!match) return null;

  const rawAmount = match[1].replace(/\s/g, "");
  const fractionValues: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
  const fractionMatch = rawAmount.match(/^(\d*)([¼½¾])$/);
  const amount = fractionMatch
    ? Number(fractionMatch[1] || 0) + fractionValues[fractionMatch[2]]
    : Number(rawAmount);

  return Number.isFinite(amount) ? { amount, unit: match[2] ?? "" } : null;
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : String(Number(amount.toFixed(2)));
}

export default function FridgeView() {
  const [storedState] = useState<StoredFridgeState>(loadStoredFridgeState);
  const [items, setItems] = useState<FridgeItem[]>(storedState.items);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState<FoodGroup>("Produce");
  const [selectedIds, setSelectedIds] = useState<number[]>(storedState.selectedIds);
  const [groceryItemCount, setGroceryItemCount] = useState(storedState.groceryItemCount);
  const [notice, setNotice] = useState("");

  const selectedCount = selectedIds.length;
  const nextId = useMemo(
    () => Math.max(0, ...items.map((item) => item.id)) + 1,
    [items],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, selectedIds, groceryItemCount }),
      );
    } catch {
      // The page still works for the current session if browser storage is unavailable.
    }
  }, [items, selectedIds, groceryItemCount]);

  function addIngredient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedQuantity = quantity.trim();

    if (!trimmedName || !trimmedQuantity) {
      setNotice("Add an ingredient name and quantity to continue.");
      return;
    }

    setItems((currentItems) => [
      ...currentItems,
      { id: nextId, name: trimmedName, quantity: trimmedQuantity, category },
    ]);
    setName("");
    setQuantity("");
    setCategory("Produce");
    setNotice(`${trimmedName} is now in your fridge.`);
  }

  function toggleItem(id: number) {
    setSelectedIds((currentIds) =>
      currentIds.includes(id)
        ? currentIds.filter((itemId) => itemId !== id)
        : [...currentIds, id],
    );
    setNotice("");
  }

  function adjustQuantity(id: number, change: 1 | -1) {
    const item = items.find((currentItem) => currentItem.id === id);
    if (!item) return;

    const parsed = parseQuantity(item.quantity);
    if (!parsed) {
      setNotice(`Start ${item.name}'s quantity with a number to use the quantity controls.`);
      return;
    }

    if (change === -1 && parsed.amount <= 1) return;

    const updatedQuantity = `${formatAmount(parsed.amount + change)}${parsed.unit}`;
    setItems((currentItems) =>
      currentItems.map((currentItem) =>
        currentItem.id === id ? { ...currentItem, quantity: updatedQuantity } : currentItem,
      ),
    );
    setNotice(`${item.name} updated to ${updatedQuantity}.`);
  }

  function addSelectedToGroceryList() {
    if (!selectedCount) {
      setNotice("Select ingredients before adding them to your grocery list.");
      return;
    }

    setGroceryItemCount((currentCount) => currentCount + selectedCount);
    setNotice(
      `${selectedCount} ingredient${selectedCount === 1 ? "" : "s"} added to your grocery list.`,
    );
    setSelectedIds([]);
  }

  return (
    <main className="fridge-page">
      <section className="fridge-header" aria-labelledby="fridge-heading">
        <div>
          <p className="fridge-eyebrow">Ingredient inventory</p>
          <h1 id="fridge-heading">What&apos;s in my fridge?</h1>
        </div>
        <div className="fridge-summary" aria-label={`${items.length} ingredients in fridge`}>
          <strong>{items.length}</strong>
          <span>ingredients on hand</span>
        </div>
      </section>

      <section className="ingredient-entry" aria-labelledby="add-ingredient-heading">
        <div>
          <h2 id="add-ingredient-heading">Add an ingredient</h2>
          <p>Use a simple quantity like “1 oz”, “½ gal”, or “2 dozen”.</p>
        </div>
        <form className="ingredient-form" onSubmit={addIngredient}>
          <label>
            Ingredient name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Tomatoes"
            />
          </label>
          <label>
            Quantity
            <input
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="e.g. 1 lb"
            />
          </label>
          <label>
            Food group
            <select value={category} onChange={(event) => setCategory(event.target.value as FoodGroup)}>
              {FOOD_GROUPS.map((group) => (
                <option key={group}>{group}</option>
              ))}
            </select>
          </label>
          <button className="primary-button" type="submit">Add ingredient</button>
        </form>
      </section>

      <section className="fridge-workspace" aria-label="Fridge ingredients">
        <div className="ingredient-list-panel">
          <div className="panel-heading">
            <div>
              <h2>My ingredients</h2>
              <p>Select items when you&apos;re ready to move them to your grocery list.</p>
            </div>
            <span className="selection-count">{selectedCount} selected</span>
          </div>

          <div className="ingredient-table" role="list">
            <div className="ingredient-table-head" aria-hidden="true">
              <span />
              <span>Ingredient</span>
              <span>Quantity</span>
              <span>Food group</span>
              <span>Adjust</span>
            </div>
            {items.map((item) => (
              <div className="ingredient-row" key={item.id} role="listitem">
                {(() => {
                  const parsedQuantity = parseQuantity(item.quantity);
                  const cannotDecrease = !parsedQuantity || parsedQuantity.amount <= 1;

                  return (
                    <>
                <label className="ingredient-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleItem(item.id)}
                    aria-label={`Select ${item.name}`}
                  />
                </label>
                <strong>{item.name}</strong>
                <span>{item.quantity}</span>
                <span className="food-group-tag">{item.category}</span>
                <div className="quantity-controls" aria-label={`Adjust ${item.name} quantity`}>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, -1)}
                    disabled={cannotDecrease}
                    aria-label={`Decrease ${item.name} quantity`}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, 1)}
                    disabled={!parsedQuantity}
                    aria-label={`Increase ${item.name} quantity`}
                  >
                    +
                  </button>
                </div>
                    </>
                  );
                })()}
              </div>
            ))}
          </div>
        </div>

      </section>
      
      <button className="primary-button" type="button" onClick={addSelectedToGroceryList}>
            Add selected to grocery list{selectedCount ? ` (${selectedCount})` : ""}
          </button>
      <p className="fridge-notice" aria-live="polite">{notice}</p>
    </main>
  );
}
