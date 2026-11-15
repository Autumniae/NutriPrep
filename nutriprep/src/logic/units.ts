import { normalizeUnit } from './groceryList'

// Minimal unit-conversion table for turning a recipe amount into store-package
// counts. Units are grouped into measurement families and converted through a
// base unit per family.
//
// IMPORTANT: converting ACROSS families (volume <-> weight) is intentionally
// unsupported — it needs per-ingredient density, which is out of scope and the
// project's documented Risk 2. `convert` returns null for incompatible units,
// and callers fall back gracefully rather than guessing.

type Family = 'volume' | 'weight' | 'count'

interface UnitDef {
  family: Family
  inBase: number // volume -> ml, weight -> g, count -> each
}

const UNITS: Record<string, UnitDef> = {
  // volume (base: ml)
  tsp: { family: 'volume', inBase: 4.92892 },
  tbsp: { family: 'volume', inBase: 14.7868 },
  cup: { family: 'volume', inBase: 236.588 },
  'fl oz': { family: 'volume', inBase: 29.5735 },
  pint: { family: 'volume', inBase: 473.176 },
  quart: { family: 'volume', inBase: 946.353 },
  gallon: { family: 'volume', inBase: 3785.41 },
  ml: { family: 'volume', inBase: 1 },
  l: { family: 'volume', inBase: 1000 },
  stick: { family: 'volume', inBase: 118.294 }, // 1 stick butter = 8 tbsp

  // weight (base: g)
  g: { family: 'weight', inBase: 1 },
  oz: { family: 'weight', inBase: 28.3495 },
  lb: { family: 'weight', inBase: 453.592 },
  kg: { family: 'weight', inBase: 1000 },

  // count (base: each)
  '': { family: 'count', inBase: 1 },
  each: { family: 'count', inBase: 1 },
  slice: { family: 'count', inBase: 1 },
  clove: { family: 'count', inBase: 1 },
  dozen: { family: 'count', inBase: 12 },
}

// Convert `qty` from one unit to another. Returns null when the units belong to
// different families (or either unit is unknown).
export function convert(qty: number, from: string, to: string): number | null {
  const f = UNITS[normalizeUnit(from)]
  const t = UNITS[normalizeUnit(to)]
  if (!f || !t || f.family !== t.family) return null
  return (qty * f.inBase) / t.inBase
}
