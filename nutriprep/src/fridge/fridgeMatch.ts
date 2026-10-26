export type Fridge = string[];

const normalize = (s: string): string => s.trim().toLowerCase();

export function addItem(fridge: Fridge, item: string): Fridge {
  const cleaned = item.trim();
  if (cleaned === "") return fridge;
  if (hasItem(fridge, cleaned)) return fridge;
  return [...fridge, cleaned];
}

export function removeItem(fridge: Fridge, item: string): Fridge {
  const key = normalize(item);
  return fridge.filter((f) => normalize(f) !== key);
}

export function hasItem(fridge: Fridge, item: string): boolean {
  const key = normalize(item);
  return fridge.some((f) => normalize(f) === key);
}
