import { describe, expect, it } from 'vitest'
import { toGroceryIngredients } from './fridgeGrocery'

describe('toGroceryIngredients', () => {
  it('uses the grocery list’s unitless convention for countable fridge items', () => {
    expect(
      toGroceryIngredients([
        { name: 'Eggs', quantity: 12, unit: 'each' },
      ]),
    ).toEqual([{ name: 'Eggs', quantity: 12, unit: '' }])
  })

  it('preserves non-count units for the grocery list to handle', () => {
    expect(
      toGroceryIngredients([
        { name: 'Baby spinach', quantity: 5, unit: 'oz' },
        { name: 'Greek yogurt', quantity: 1, unit: 'tub' },
      ]),
    ).toEqual([
      { name: 'Baby spinach', quantity: 5, unit: 'oz' },
      { name: 'Greek yogurt', quantity: 1, unit: 'tub' },
    ])
  })
})
