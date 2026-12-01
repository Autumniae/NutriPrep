import { describe, it, expect } from 'vitest'
import { parseMeasure, parseRecipeIngredients } from './parseMeasure'
import { planAgainstFridge, type FridgeItem } from './fridge'
import { evaluateRecipeSearchMatches } from './recipeFridgeReadiness'
import { buildGroceryList, normalizeName } from './groceryList'
import { toShoppingItem, formatBuy, formatNeed } from './shopping'
import { categoryOf, groupByCategory } from './categories'
import {
  toFridgeUnit,
  toFridgeCategory,
  mergeIntoFridge,
  type FridgeItem as FridgeStockItem,
} from './fridgeWrite'
import type { Ingredient } from '../types'

describe('parseMeasure', () => {
  it('parses clean measures', () => {
    expect(parseMeasure('1 cup')).toEqual({ quantity: 1, unit: 'cup' })
    expect(parseMeasure('2 tbsp')).toEqual({ quantity: 2, unit: 'tbsp' })
  })
  it('parses fractions, mixed fractions, and unicode fractions', () => {
    expect(parseMeasure('1/2')).toEqual({ quantity: 0.5, unit: '' })
    expect(parseMeasure('1 1/2 cups')).toEqual({ quantity: 1.5, unit: 'cup' })
    expect(parseMeasure('½ cup')).toEqual({ quantity: 0.5, unit: 'cup' })
  })
  it('parses a number stuck to its unit', () => {
    expect(parseMeasure('400g')).toEqual({ quantity: 400, unit: 'g' })
  })
  it('normalizes unit spellings incl. the tblsp misspelling', () => {
    expect(parseMeasure('1 Tablespoon').unit).toBe('tbsp')
    expect(parseMeasure('2 tblsp').unit).toBe('tbsp')
  })
  it('treats descriptor words as countable, not units', () => {
    expect(parseMeasure('2 finely chopped')).toEqual({ quantity: 2, unit: '' })
    expect(parseMeasure('1 large')).toEqual({ quantity: 1, unit: '' })
  })
  it('maps vague measures to the smallest sensible unit', () => {
    expect(parseMeasure('to taste')).toEqual({ quantity: 0.125, unit: 'tsp' })
    expect(parseMeasure('a pinch')).toEqual({ quantity: 0.125, unit: 'tsp' })
  })
  it('handles ranges, parentheticals, and empty input', () => {
    expect(parseMeasure('2-3 cups')).toEqual({ quantity: 2, unit: 'cup' })
    expect(parseMeasure('1 (14 oz) can')).toEqual({ quantity: 1, unit: 'can' })
    expect(parseMeasure('')).toEqual({ quantity: 1, unit: '' })
  })
})

describe('parseRecipeIngredients', () => {
  it('reads numbered fields, skips blanks, lowercases names', () => {
    const recipe = {
      strIngredient1: 'Rice',
      strMeasure1: '1 cup',
      strIngredient2: 'Eggs',
      strMeasure2: '2',
      strIngredient3: '',
      strMeasure3: '',
    }
    expect(parseRecipeIngredients(recipe)).toEqual([
      { name: 'rice', quantity: 1, unit: 'cup' },
      { name: 'eggs', quantity: 2, unit: '' },
    ])
  })
})

describe('planAgainstFridge', () => {
  const fridge: FridgeItem[] = [
    { name: 'rice', quantity: 2, unit: 'cup' },
    { name: 'eggs', quantity: 6, unit: 'each' },
    { name: 'flour', quantity: 1, unit: 'bag' },
  ]
  it('buys the full amount when not in the fridge', () => {
    const [line] = planAgainstFridge([{ name: 'milk', quantity: 1, unit: 'cup' }], fridge)
    expect(line.status).toBe('buy')
    expect(line.buy).toEqual({ name: 'milk', quantity: 1, unit: 'cup' })
  })
  it('marks have-enough when the fridge covers it (same unit)', () => {
    const [line] = planAgainstFridge([{ name: 'rice', quantity: 2, unit: 'cup' }], fridge)
    expect(line.status).toBe('have-enough')
    expect(line.buy).toBeUndefined()
  })
  it('buys only the remainder when partially owned', () => {
    const [line] = planAgainstFridge([{ name: 'rice', quantity: 3, unit: 'cup' }], fridge)
    expect(line.status).toBe('buy')
    expect(line.buy).toEqual({ name: 'rice', quantity: 1, unit: 'cup' })
  })
  it('treats fridge "each" and recipe "" as the same countable unit', () => {
    const [line] = planAgainstFridge([{ name: 'eggs', quantity: 4, unit: '' }], fridge)
    expect(line.status).toBe('have-enough') // 6 each covers 4
  })
  it('flags and buys full when units cannot be compared', () => {
    const [line] = planAgainstFridge([{ name: 'flour', quantity: 2, unit: 'cup' }], fridge)
    expect(line.status).toBe('have-some')
    expect(line.buy).toEqual({ name: 'flour', quantity: 2, unit: 'cup' })
    expect(line.owned).toEqual({ quantity: 1, unit: 'bag' })
  })
})

describe('evaluateRecipeSearchMatches', () => {
  const fridge: FridgeItem[] = [
    { name: 'eggs', quantity: 6, unit: 'each' },
    { name: 'rice', quantity: 2, unit: 'cup' },
  ]

  it('ranks name-search results by strict fridge readiness and preserves line details', () => {
    const recipes = [
      {
        idMeal: 'missing',
        strMeal: 'Missing Milk',
        strIngredient1: 'Milk',
        strMeasure1: '1 cup',
      },
      {
        idMeal: 'partial',
        strMeal: 'Eggs and Rice',
        strIngredient1: 'Eggs',
        strMeasure1: '2',
        strIngredient2: 'Rice',
        strMeasure2: '3 cups',
      },
      {
        idMeal: 'ready',
        strMeal: 'Simple Eggs',
        strIngredient1: 'Eggs',
        strMeasure1: '2',
      },
    ]

    const result = evaluateRecipeSearchMatches(recipes, fridge)

    expect(result.recipes.map((recipe) => recipe.idMeal)).toEqual([
      'ready',
      'partial',
      'missing',
    ])
    expect(result.readinessById.ready.isReadyToCook).toBe(true)
    expect(result.readinessById.partial.readyRatio).toBe(0.5)
    expect(result.readinessById.partial.isReadyToCook).toBe(false)
    expect(result.readinessById.partial.plan[1].buy).toEqual({
      name: 'rice',
      quantity: 1,
      unit: 'cup',
    })
    expect(result.readinessById.missing.missingOrToBuyCount).toBe(1)
    expect(recipes.map((recipe) => recipe.idMeal)).toEqual([
      'missing',
      'partial',
      'ready',
    ])
  })
})

describe('buildGroceryList', () => {
  const recipe = (ingredients: Ingredient[]) => ({
    id: 'r', name: 'r', dietaryTags: [], ingredients,
  })
  it('combines matching name + unit', () => {
    const list = buildGroceryList([
      recipe([{ name: 'eggs', quantity: 2, unit: '' }]),
      recipe([{ name: 'eggs', quantity: 3, unit: '' }]),
    ])
    expect(list).toEqual([{ name: 'eggs', quantity: 5, unit: '' }])
  })
  it('keeps different units separate', () => {
    const list = buildGroceryList([
      recipe([{ name: 'rice', quantity: 1, unit: 'cup' }]),
      recipe([{ name: 'rice', quantity: 200, unit: 'g' }]),
    ])
    expect(list).toHaveLength(2)
  })
  it('returns an empty list for an empty plan', () => {
    expect(buildGroceryList([])).toEqual([])
  })
  it('tracks and dedupes which recipes need each ingredient', () => {
    const list = buildGroceryList([
      recipe([{ name: 'eggs', quantity: 2, unit: '', source: 'Omelette' }]),
      recipe([{ name: 'eggs', quantity: 3, unit: '', source: 'Fried Rice' }]),
      recipe([{ name: 'eggs', quantity: 1, unit: '', source: 'Omelette' }]),
    ])
    expect(list[0].quantity).toBe(6)
    expect(list[0].recipes).toEqual(['Omelette', 'Fried Rice'])
  })
  it('normalizeName lowercases and trims', () => {
    expect(normalizeName('  Eggs ')).toBe('eggs')
  })
})

describe('shopping (buy amounts)', () => {
  it('computes package counts for known ingredients', () => {
    const item = toShoppingItem({ name: 'eggs', quantity: 7, unit: '' })
    expect(formatBuy(item)).toBe('1 dozen')
  })
  it('falls back to the needed amount when no package size is known', () => {
    const item = toShoppingItem({ name: 'harissa paste', quantity: 2, unit: 'tbsp' })
    expect(item.buyCount).toBeNull()
    expect(formatBuy(item)).toBe('2 tbsp') // not "—"
  })
  it('formats the needed amount', () => {
    expect(formatNeed({ name: 'x', quantity: 2, unit: 'cup' })).toBe('2 cup')
    expect(formatNeed({ name: 'x', quantity: 3, unit: '' })).toBe('3')
  })
})

describe('categories', () => {
  it('uses the exact map first', () => {
    expect(categoryOf('eggs')).toBe('Protein')
    expect(categoryOf('milk')).toBe('Dairy')
  })
  it('falls back to keyword matching for arbitrary ingredients', () => {
    expect(categoryOf('grilled chicken breast')).toBe('Protein')
    expect(categoryOf('mature cheddar cheese')).toBe('Dairy')
    expect(categoryOf('basmati rice')).toBe('Grains')
    expect(categoryOf('red onion')).toBe('Produce')
    expect(categoryOf('olive oil')).toBe('Pantry')
  })
  it('returns Other for the unknown', () => {
    expect(categoryOf('unicorn dust')).toBe('Other')
  })
  it('groups items in category order, skipping empty categories', () => {
    const groups = groupByCategory([
      toShoppingItem({ name: 'olive oil', quantity: 1, unit: 'tbsp' }),
      toShoppingItem({ name: 'eggs', quantity: 2, unit: '' }),
    ])
    expect(groups.map((g) => g.category)).toEqual(['Protein', 'Pantry'])
  })
})

describe('fridgeWrite (check-off -> fridge)', () => {
  it('passes through units the fridge already accepts', () => {
    expect(toFridgeUnit(2, 'tbsp')).toEqual({ quantity: 2, unit: 'tbsp' })
    expect(toFridgeUnit(1, 'g')).toEqual({ quantity: 1, unit: 'g' })
  })
  it('maps countable "" to the fridge unit "each"', () => {
    expect(toFridgeUnit(3, '')).toEqual({ quantity: 3, unit: 'each' })
  })
  it('converts within a family to an accepted unit', () => {
    // ml -> cup (volume), kg -> g (weight)
    expect(toFridgeUnit(236.588, 'ml')).toEqual({ quantity: 1, unit: 'cup' })
    expect(toFridgeUnit(2, 'kg')).toEqual({ quantity: 2000, unit: 'g' })
  })
  it('falls back to "each" for units the fridge cannot represent', () => {
    // "can" is unknown to the unit table -> recorded as a countable, not dropped
    expect(toFridgeUnit(2, 'can')).toEqual({ quantity: 2, unit: 'each' })
  })
  it('maps the grocery "Grains" category to the fridge "Grain"', () => {
    expect(toFridgeCategory('basmati rice')).toBe('Grain')
    expect(toFridgeCategory('eggs')).toBe('Protein')
    expect(toFridgeCategory('unicorn dust')).toBe('Other')
  })
  it('appends new collected items with fresh numeric ids', () => {
    const existing: FridgeStockItem[] = [
      { id: 5, name: 'Eggs', quantity: 12, unit: 'each', category: 'Protein' },
    ]
    const result = mergeIntoFridge(existing, [
      { name: 'milk', quantity: 1, unit: 'cup' },
    ])
    expect(result).toHaveLength(2)
    expect(result[1]).toEqual({
      id: 6,
      name: 'Milk',
      quantity: 1,
      unit: 'cup',
      category: 'Dairy',
    })
  })
  it('combines with an existing fridge item when name and mapped unit match', () => {
    const existing: FridgeStockItem[] = [
      { id: 1, name: 'Eggs', quantity: 6, unit: 'each', category: 'Protein' },
    ]
    const result = mergeIntoFridge(existing, [
      { name: 'eggs', quantity: 4, unit: '' }, // "" maps to "each"
    ])
    expect(result).toHaveLength(1)
    expect(result[0].quantity).toBe(10)
  })
  it('only produces fridge-legal units and categories (survives the loader)', () => {
    const result = mergeIntoFridge(
      [],
      [
        { name: 'garlic', quantity: 2, unit: 'clove' },
        { name: 'coconut milk', quantity: 400, unit: 'ml' },
        { name: 'rice', quantity: 1, unit: 'cup' },
      ],
    )
    const legalUnits = ['each', 'oz', 'lb', 'cup', 'gal', 'g', 'tsp', 'tbsp']
    const legalCats = ['Produce', 'Dairy', 'Protein', 'Grain', 'Pantry', 'Other']
    for (const item of result) {
      expect(legalUnits).toContain(item.unit)
      expect(legalCats).toContain(item.category)
      expect(item.quantity).toBeGreaterThan(0)
      expect(typeof item.id).toBe('number')
    }
  })
})
