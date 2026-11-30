import { describe, expect, it } from 'vitest'
import {
  createGroceryQuantityInputs,
  parsePositiveQuantity,
  removeFridgeItem,
  toGroceryIngredients,
} from './fridgeGrocery'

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

describe('grocery quantity inputs', () => {
  it('defaults every selected item to its current fridge quantity', () => {
    expect(
      createGroceryQuantityInputs([
        { id: 1, quantity: 2 },
        { id: 4, quantity: 5.5 },
      ]),
    ).toEqual({ 1: '2', 4: '5.5' })
  })

  it('accepts only finite positive quantities', () => {
    expect(parsePositiveQuantity('2.5')).toBe(2.5)
    expect(parsePositiveQuantity('0')).toBeNull()
    expect(parsePositiveQuantity('-1')).toBeNull()
    expect(parsePositiveQuantity('')).toBeNull()
    expect(parsePositiveQuantity('not a number')).toBeNull()
  })
})

describe('removeFridgeItem', () => {
  it('removes the depleted item and clears its selection', () => {
    const items = [
      { id: 1, name: 'Eggs' },
      { id: 2, name: 'Milk' },
    ]

    expect(removeFridgeItem(items, [1, 2], 2)).toEqual({
      items: [{ id: 1, name: 'Eggs' }],
      selectedIds: [1],
    })
  })
})
