// PLACEHOLDER packaging data: the standard store size you buy each ingredient
// in. `size` + `unit` describe how much is in one package, so the shopping
// logic can compute how many packages to buy for the amount a plan needs.
//
// This is sample data for the prototype. A real version would be maintained
// alongside the recipe dataset (and is a new data requirement to discuss with
// the team — see Risk 2 / excluded "unit conversion" scope).

export interface Packaging {
  label: string // what you buy, e.g. "carton", "dozen", "stick" ('' = sold individually)
  size: number // how much one package contains...
  unit: string // ...expressed in this unit (must be convertible to the recipe's unit)
}

// Keyed by normalized (lowercase) ingredient name.
export const PACKAGING: Record<string, Packaging> = {
  butter: { label: 'stick', size: 1, unit: 'stick' },
  eggs: { label: 'dozen', size: 12, unit: '' },
  milk: { label: 'carton', size: 1, unit: 'quart' },
  cheese: { label: 'block', size: 2, unit: 'cup' },
  spinach: { label: 'bag', size: 4, unit: 'cup' },
  rice: { label: 'bag', size: 10, unit: 'cup' },
  peas: { label: 'bag', size: 4, unit: 'cup' },
  'soy sauce': { label: 'bottle', size: 16, unit: 'tbsp' },
  'greek yogurt': { label: 'tub', size: 4, unit: 'cup' },
  honey: { label: 'jar', size: 32, unit: 'tbsp' },
  banana: { label: '', size: 1, unit: '' }, // bought individually
  pasta: { label: 'box', size: 8, unit: 'cup' },
  'olive oil': { label: 'bottle', size: 32, unit: 'tbsp' },
  bread: { label: 'loaf', size: 20, unit: 'slice' },
  'peanut butter': { label: 'jar', size: 32, unit: 'tbsp' },
}
