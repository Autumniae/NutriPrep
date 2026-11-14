import type { Ingredient } from '../types'

// Best-effort parser that turns a free-text recipe "measure" (TheMealDB /
// Recipe Finder style, e.g. "1 cup", "1/2", "400g", "to taste") into a
// structured { quantity, unit } the grocery list can use.
//
// Philosophy: parse the clear cases accurately; for vague measures like
// "a pinch" or "to taste", fall back to the SMALLEST sensible real amount
// rather than giving up. It is intentionally forgiving — it never throws.

export interface ParsedMeasure {
  quantity: number
  unit: string
}

// Vague/descriptive measures mapped to the smallest amount that still makes
// sense, so they can live on the grocery list instead of being dropped.
const DESCRIPTIVE: Record<string, ParsedMeasure> = {
  'to taste': { quantity: 0.125, unit: 'tsp' }, // ~a pinch
  'as needed': { quantity: 0.125, unit: 'tsp' },
  'a pinch': { quantity: 0.125, unit: 'tsp' },
  pinch: { quantity: 0.125, unit: 'tsp' },
  dash: { quantity: 0.125, unit: 'tsp' },
  'a dash': { quantity: 0.125, unit: 'tsp' },
  sprinkle: { quantity: 0.125, unit: 'tsp' },
  splash: { quantity: 1, unit: 'tsp' },
  'a splash': { quantity: 1, unit: 'tsp' },
  drizzle: { quantity: 1, unit: 'tsp' },
  'a drizzle': { quantity: 1, unit: 'tsp' },
  handful: { quantity: 0.25, unit: 'cup' },
  'a handful': { quantity: 0.25, unit: 'cup' },
  'for serving': { quantity: 1, unit: '' },
  'to serve': { quantity: 1, unit: '' },
  garnish: { quantity: 1, unit: '' },
  'to garnish': { quantity: 1, unit: '' },
}

// Common unicode fractions → decimal value.
const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 0.25,
  '¾': 0.75,
  '⅕': 0.2,
  '⅙': 1 / 6,
  '⅛': 0.125,
  '⅜': 0.375,
}

// Words that sit where a unit would go but are really descriptions, not units
// (e.g. "1 large", "2 finely chopped"). When one lands in the unit slot, the
// item is treated as countable ("") instead of carrying a junk unit.
const DESCRIPTORS = new Set([
  'chopped', 'sliced', 'diced', 'minced', 'grated', 'crushed', 'beaten',
  'ground', 'finely', 'freshly', 'fresh', 'large', 'medium', 'small', 'whole',
  'ripe', 'cooked', 'peeled', 'boneless', 'skinless', 'shredded', 'melted',
  'softened', 'halved', 'quartered', 'crumbled', 'cubed', 'mashed', 'toasted',
  'roasted', 'for', 'of',
])

// Unit spelling variants → the canonical unit the grocery logic expects.
const UNIT_ALIASES: Record<string, string> = {
  tbsp: 'tbsp', tbs: 'tbsp', tblsp: 'tbsp', tblsps: 'tbsp', tbsps: 'tbsp',
  tablespoon: 'tbsp', tablespoons: 'tbsp',
  tsp: 'tsp', tsps: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  cup: 'cup', cups: 'cup',
  g: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kilogram: 'kg', kilograms: 'kg',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  ml: 'ml', milliliter: 'ml', milliliters: 'ml',
  l: 'l', liter: 'l', litre: 'l', liters: 'l', litres: 'l',
  pinch: 'pinch',
  clove: 'clove', cloves: 'clove',
  can: 'can', cans: 'can',
  slice: 'slice', slices: 'slice',
}

function normalizeUnit(word: string): string {
  const cleaned = word.trim().toLowerCase().replace(/[^a-z]/g, '')
  if (!cleaned) return ''
  if (DESCRIPTORS.has(cleaned)) return '' // a description, not a unit → countable
  if (UNIT_ALIASES[cleaned]) return UNIT_ALIASES[cleaned]
  // Unknown unit: keep it, de-pluralized, so it still shows on the list.
  return cleaned.replace(/s$/, '')
}

// Parse a run of number tokens: "1 1/2" -> 1.5, "1/2" -> 0.5, "2.5" -> 2.5.
function parseNumber(text: string): number | null {
  const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)/) // "1 1/2"
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = text.match(/^(\d+)\/(\d+)/) // "1/2"
  if (frac) return Number(frac[1]) / Number(frac[2])
  const dec = text.match(/^(\d*\.?\d+)/) // "2" or "2.5" or "400"
  if (dec) return Number(dec[1])
  return null
}

export function parseMeasure(raw: string): ParsedMeasure {
  let text = (raw ?? '').trim().toLowerCase()
  if (!text) return { quantity: 1, unit: '' }

  // Vague measures first.
  if (DESCRIPTIVE[text]) return DESCRIPTIVE[text]

  // Lone unicode fraction, e.g. "½ cup".
  for (const [symbol, value] of Object.entries(UNICODE_FRACTIONS)) {
    if (text.startsWith(symbol)) {
      const rest = text.slice(symbol.length).trim()
      return { quantity: value, unit: normalizeUnit(rest.split(/\s+/)[0] ?? '') }
    }
  }

  // Clean up: drop parentheticals "1 (14 oz) can" and collapse ranges "2-3"/"2 to 3" to the low end.
  text = text.replace(/\([^)]*\)/g, ' ')
  text = text.replace(/(\d)\s*(?:-|–|to)\s*\d+(\.\d+)?/g, '$1')
  text = text.replace(/\s+/g, ' ').trim()

  const quantity = parseNumber(text)
  if (quantity === null) {
    // Words but no number (e.g. "some", or an unknown token). Treat as 1 of it.
    return { quantity: 1, unit: normalizeUnit(text.split(/\s+/)[0] ?? '') }
  }

  // Strip the number we matched, then take the next word as the unit.
  const rest = text.replace(/^\d+\s+\d+\/\d+|^\d+\/\d+|^\d*\.?\d+/, '').trim()
  const unit = normalizeUnit(rest.split(/\s+/)[0] ?? '')
  return { quantity, unit }
}

// A minimal view of a Recipe Finder recipe: numbered ingredient/measure fields.
type RecipeLike = Record<string, string | undefined>

// Convert a whole Recipe Finder recipe (strIngredient1..20 / strMeasure1..20)
// into the grocery list's Ingredient[] shape. Skips blank ingredient slots.
export function parseRecipeIngredients(recipe: RecipeLike): Ingredient[] {
  const out: Ingredient[] = []
  for (let i = 1; i <= 20; i++) {
    const name = (recipe[`strIngredient${i}`] ?? '').trim()
    if (!name) continue
    const measure = recipe[`strMeasure${i}`] ?? ''
    const { quantity, unit } = parseMeasure(measure)
    out.push({ name: name.toLowerCase(), quantity, unit })
  }
  return out
}
