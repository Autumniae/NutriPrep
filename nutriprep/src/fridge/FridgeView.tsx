import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { appendAddedIngredients } from "../logic/groceryShared";
import { toGroceryIngredients } from "./fridgeGrocery";
import "./FridgeView.css";

type FoodGroup = "Produce" | "Dairy" | "Protein" | "Grain"  | "Other";
type QuantityUnit = "each" | "oz" | "lb" | "cup" | "gal" | "tub" | "bag";

type FridgeItem = {
  id: number;
  name: string;
  quantity: number;
  unit: QuantityUnit;
  category: FoodGroup;
};

const FOOD_GROUPS: FoodGroup[] = [
  "Produce",
  "Dairy",
  "Protein",
  "Grain",
  "Other",
];

const QUANTITY_UNITS: QuantityUnit[] = ["each", "oz", "lb", "cup", "gal", "tub", "bag"];

const INITIAL_ITEMS: FridgeItem[] = [
  { id: 1, name: "Avocados", quantity: 2, unit: "each", category: "Produce" },
  { id: 2, name: "Greek yogurt", quantity: 1, unit: "tub", category: "Dairy" },
  { id: 3, name: "Eggs", quantity: 12, unit: "each", category: "Protein" },
  { id: 4, name: "Baby spinach", quantity: 5, unit: "oz", category: "Produce" },
];

const STORAGE_KEY = "nutriprep:fridge:v1";

type StoredFridgeState = {
  items: FridgeItem[];
  selectedIds: number[];
};

function isFridgeItem(value: unknown): value is FridgeItem {
  if (!value || typeof value !== "object") return false;

  const item = value as Partial<FridgeItem>;
  return (
    typeof item.id === "number" &&
    typeof item.name === "string" &&
    typeof item.quantity === "number" &&
    Number.isFinite(item.quantity) &&
    item.quantity > 0 &&
    typeof item.unit === "string" &&
    QUANTITY_UNITS.includes(item.unit as QuantityUnit) &&
    typeof item.category === "string" &&
    FOOD_GROUPS.includes(item.category as FoodGroup)
  );
}

function migrateLegacyItem(value: unknown): FridgeItem | null {
  if (!value || typeof value !== "object") return null;

  const item = value as {
    id?: unknown;
    name?: unknown;
    quantity?: unknown;
    category?: unknown;
  };
  if (
    typeof item.id !== "number" ||
    typeof item.name !== "string" ||
    typeof item.quantity !== "string" ||
    typeof item.category !== "string" ||
    !FOOD_GROUPS.includes(item.category as FoodGroup)
  ) {
    return null;
  }

  const match = item.quantity.trim().match(/^(\d+(?:\.\d+)?)\s+(whole|dozen|each|oz|lb|cup|gal|tub|bag)$/);
  if (!match) return null;

  const amount = Number(match[1]);
  const legacyUnit = match[2];
  const quantity = legacyUnit === "dozen" ? amount * 12 : amount;
  const unit: QuantityUnit = legacyUnit === "whole" || legacyUnit === "dozen" ? "each" : legacyUnit;

  return { id: item.id, name: item.name, quantity, unit, category: item.category as FoodGroup };
}

function loadStoredFridgeState(): StoredFridgeState {
  const fallback = { items: INITIAL_ITEMS, selectedIds: [] };
  if (typeof window === "undefined") return fallback;

  try {
    const savedState = window.localStorage.getItem(STORAGE_KEY);
    if (!savedState) return fallback;

    const parsedState = JSON.parse(savedState) as Partial<StoredFridgeState>;
    const items = Array.isArray(parsedState.items)
      ? parsedState.items
        .map((item) => (isFridgeItem(item) ? item : migrateLegacyItem(item)))
        .filter((item): item is FridgeItem => item !== null)
      : fallback.items;
    const validItemIds = new Set(items.map((item) => item.id));
    const selectedIds = Array.isArray(parsedState.selectedIds)
      ? parsedState.selectedIds.filter(
        (id): id is number => typeof id === "number" && validItemIds.has(id),
      )
      : [];
    return { items, selectedIds };
  } catch {
    return fallback;
  }
}

export default function FridgeView() {
  const [storedState] = useState<StoredFridgeState>(loadStoredFridgeState);
  const [items, setItems] = useState<FridgeItem[]>(storedState.items);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState<QuantityUnit>("each");
  const [category, setCategory] = useState<FoodGroup>("Produce");
  const [selectedIds, setSelectedIds] = useState<number[]>(storedState.selectedIds);
  const [notice, setNotice] = useState("");
  const [isGroceryQuantityDialogOpen, setIsGroceryQuantityDialogOpen] = useState(false);
  const [groceryQuantities, setGroceryQuantities] = useState<Record<number, string>>({});
  const [groceryQuantityError, setGroceryQuantityError] = useState("");
  const [depletedItem, setDepletedItem] = useState<FridgeItem | null>(null);
  const [zeroStockStep, setZeroStockStep] = useState<"confirm" | "restock" | null>(null);
  const [restockQuantity, setRestockQuantity] = useState("1");
  const [restockQuantityError, setRestockQuantityError] = useState("");

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );
  const selectedCount = selectedItems.length;
  const nextId = useMemo(
    () => Math.max(0, ...items.map((item) => item.id)) + 1,
    [items],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, selectedIds }),
      );
    } catch {
      // The page still works for the current session if browser storage is unavailable.
    }
  }, [items, selectedIds]);

  function addIngredient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const numericQuantity = Number(quantity);

    if (!trimmedName || !Number.isFinite(numericQuantity) || numericQuantity <= 0) {
      setNotice("Add an ingredient name and a quantity greater than zero to continue.");
      return;
    }

    setItems((currentItems) => [
      ...currentItems,
      { id: nextId, name: trimmedName, quantity: numericQuantity, unit, category },
    ]);
    setName("");
    setQuantity("1");
    setUnit("each");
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

    if (change === -1 && item.quantity <= 1) {
      setDepletedItem(item);
      setZeroStockStep("confirm");
      return;
    }

    const updatedQuantity = item.quantity + change;
    setItems((currentItems) =>
      currentItems.map((currentItem) =>
        currentItem.id === id ? { ...currentItem, quantity: updatedQuantity } : currentItem,
      ),
    );
    setNotice(`${item.name} updated to ${updatedQuantity} ${item.unit}.`);
  }

  function closeZeroStockDialog() {
    setDepletedItem(null);
    setZeroStockStep(null);
    setRestockQuantityError("");
  }

  function removeDepletedItem() {
    if (!depletedItem) return;

    setItems((currentItems) => currentItems.filter((item) => item.id !== depletedItem.id));
    setSelectedIds((currentIds) => currentIds.filter((id) => id !== depletedItem.id));
  }

  function removeWithoutAdding() {
    if (!depletedItem) return;

    const itemName = depletedItem.name;
    removeDepletedItem();
    closeZeroStockDialog();
    setNotice(`${itemName} was removed from your fridge.`);
  }

  function openRestockQuantityDialog() {
    if (!depletedItem) return;

    setRestockQuantity("1");
    setRestockQuantityError("");
    setZeroStockStep("restock");
  }

  function addDepletedItemToGroceryList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!depletedItem) return;

    const numericQuantity = Number(restockQuantity);
    if (!Number.isFinite(numericQuantity) || numericQuantity <= 0) {
      setRestockQuantityError("Enter a quantity greater than zero to continue.");
      return;
    }

    appendAddedIngredients(
      toGroceryIngredients([{ ...depletedItem, quantity: numericQuantity }]),
    );
    const itemName = depletedItem.name;
    removeDepletedItem();
    closeZeroStockDialog();
    setNotice(`${itemName} was added to your grocery list and removed from your fridge.`);
  }

  function openGroceryQuantityDialog() {
    if (!selectedCount) {
      setNotice("Select ingredients before adding them to your grocery list.");
      return;
    }

    setGroceryQuantities(
      selectedItems.reduce<Record<number, string>>((quantities, item) => {
        quantities[item.id] = String(item.quantity);
        return quantities;
      }, {}),
    );
    setGroceryQuantityError("");
    setIsGroceryQuantityDialogOpen(true);
  }

  function updateGroceryQuantity(id: number, value: string) {
    setGroceryQuantities((currentQuantities) => ({
      ...currentQuantities,
      [id]: value,
    }));
    setGroceryQuantityError("");
  }

  function addSelectedToGroceryList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const itemsToAdd = selectedItems.map((item) => ({
      ...item,
      quantity: Number(groceryQuantities[item.id]),
    }));

    if (itemsToAdd.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      setGroceryQuantityError("Enter a quantity greater than zero for every ingredient.");
      return;
    }

    appendAddedIngredients(toGroceryIngredients(itemsToAdd));
    setIsGroceryQuantityDialogOpen(false);
    setGroceryQuantities({});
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
          <p>Store the number and unit separately for more reliable inventory updates.</p>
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
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="e.g. 12"
            />
          </label>
          <label>
            Unit
            <select value={unit} onChange={(event) => setUnit(event.target.value as QuantityUnit)}>
              {QUANTITY_UNITS.map((quantityUnit) => (
                <option key={quantityUnit}>{quantityUnit}</option>
              ))}
            </select>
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
              <span>Unit</span>
              <span>Food group</span>
              <span>Adjust</span>
            </div>
            {items.map((item) => (
              <div className="ingredient-row" key={item.id} role="listitem">
                <label className="ingredient-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleItem(item.id)}
                    aria-label={`Select ${item.name}`}
                  />
                </label>
                <strong>{item.name}</strong>
                <span className="item-quantity">{item.quantity}</span>
                <span className="unit-label">{item.unit}</span>
                <span className="food-group-tag">{item.category}</span>
                <div className="quantity-controls" aria-label={`Adjust ${item.name} quantity`}>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, -1)}
                    aria-label={`Decrease ${item.name} quantity`}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, 1)}
                    aria-label={`Increase ${item.name} quantity`}
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </section>
      
      <button className="primary-button" type="button" onClick={openGroceryQuantityDialog}>
            Add selected to grocery list{selectedCount ? ` (${selectedCount})` : ""}
          </button>
      <p className="fridge-notice" aria-live="polite">{notice}</p>

      {isGroceryQuantityDialogOpen && (
        <div className="grocery-quantity-overlay">
          <section
            className="grocery-quantity-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="grocery-quantity-heading"
          >
            <h2 id="grocery-quantity-heading">Choose grocery quantities</h2>
            <p>
              Adjust the quantities to add. Units stay the same as your fridge inventory.
            </p>
            <form onSubmit={addSelectedToGroceryList}>
              <div className="grocery-quantity-list">
                {selectedItems.map((item) => (
                  <label className="grocery-quantity-row" key={item.id}>
                    <span>{item.name}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={groceryQuantities[item.id] ?? ""}
                      onChange={(event) => updateGroceryQuantity(item.id, event.target.value)}
                      aria-label={`Quantity of ${item.name} to add`}
                    />
                    <span className="grocery-quantity-unit">{item.unit}</span>
                  </label>
                ))}
              </div>
              {groceryQuantityError && (
                <p className="grocery-quantity-error" role="alert">
                  {groceryQuantityError}
                </p>
              )}
              <div className="grocery-quantity-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setIsGroceryQuantityDialogOpen(false)}
                >
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Add to grocery list
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {zeroStockStep === "confirm" && depletedItem && (
        <div className="grocery-quantity-overlay">
          <section
            className="zero-stock-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="zero-stock-heading"
          >
            <h2 id="zero-stock-heading">You&apos;re out of {depletedItem.name}</h2>
            <p>Would you like to add it to your grocery list?</p>
            <div className="zero-stock-actions">
              <button className="secondary-button" type="button" onClick={closeZeroStockDialog}>
                Cancel
              </button>
              <button className="secondary-button" type="button" onClick={removeWithoutAdding}>
                Remove from fridge
              </button>
              <button className="primary-button" type="button" onClick={openRestockQuantityDialog}>
                Add to grocery list
              </button>
            </div>
          </section>
        </div>
      )}

      {zeroStockStep === "restock" && depletedItem && (
        <div className="grocery-quantity-overlay">
          <section
            className="zero-stock-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="restock-quantity-heading"
          >
            <h2 id="restock-quantity-heading">Add {depletedItem.name} to your grocery list</h2>
            <p>Choose how much to add. The unit stays fixed to your fridge inventory.</p>
            <form onSubmit={addDepletedItemToGroceryList}>
              <label className="restock-quantity-field">
                <span>Quantity</span>
                <div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={restockQuantity}
                    onChange={(event) => {
                      setRestockQuantity(event.target.value);
                      setRestockQuantityError("");
                    }}
                    aria-label={`Quantity of ${depletedItem.name} to add`}
                    autoFocus
                  />
                  <span>{depletedItem.unit}</span>
                </div>
              </label>
              {restockQuantityError && (
                <p className="grocery-quantity-error" role="alert">
                  {restockQuantityError}
                </p>
              )}
              <div className="zero-stock-actions">
                <button className="secondary-button" type="button" onClick={closeZeroStockDialog}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Add to grocery list
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
