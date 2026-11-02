import type { Ingredient } from '../types'

// BRIDGE DATA: ingredients for each recipe in the shared recipe list
// (calendar_view/recipes.ts), keyed by that recipe's id. The shared dataset
// currently only has { id, name, tags } with no ingredients, and the grocery
// list is built FROM ingredients — so this file supplies them for now.
//
// This is a stopgap that lives on the grocery feature's side so it doesn't
// modify the shared recipes.ts. The long-term fix is to add an `ingredients`
// field to the shared recipe type and fill it in there (a team decision).
// Ingredient names are kept lowercase and consistent so matching ones combine.

export const RECIPE_INGREDIENTS: Record<string, Ingredient[]> = {
  '1': [
    { name: 'chicken', quantity: 1, unit: 'lb' },
    { name: 'bell pepper', quantity: 1, unit: '' },
    { name: 'soy sauce', quantity: 2, unit: 'tbsp' },
    { name: 'rice', quantity: 1, unit: 'cup' },
  ],
  '2': [
    { name: 'eggs', quantity: 3, unit: '' },
    { name: 'milk', quantity: 0.25, unit: 'cup' },
    { name: 'cheese', quantity: 0.5, unit: 'cup' },
    { name: 'spinach', quantity: 1, unit: 'cup' },
  ],
  '3': [
    { name: 'lentils', quantity: 1, unit: 'cup' },
    { name: 'carrot', quantity: 2, unit: '' },
    { name: 'onion', quantity: 1, unit: '' },
    { name: 'vegetable broth', quantity: 4, unit: 'cup' },
  ],
  '4': [
    { name: 'greek yogurt', quantity: 1, unit: 'cup' },
    { name: 'granola', quantity: 0.5, unit: 'cup' },
    { name: 'berries', quantity: 0.5, unit: 'cup' },
  ],
  '5': [
    { name: 'black beans', quantity: 1, unit: 'cup' },
    { name: 'tortillas', quantity: 3, unit: '' },
    { name: 'avocado', quantity: 1, unit: '' },
    { name: 'salsa', quantity: 0.5, unit: 'cup' },
  ],
  '6': [
    { name: 'chickpeas', quantity: 1, unit: 'cup' },
    { name: 'coconut milk', quantity: 1, unit: 'cup' },
    { name: 'curry paste', quantity: 2, unit: 'tbsp' },
    { name: 'rice', quantity: 1, unit: 'cup' },
  ],
  '7': [
    { name: 'salmon', quantity: 1, unit: 'lb' },
    { name: 'rice', quantity: 1, unit: 'cup' },
    { name: 'lemon', quantity: 1, unit: '' },
    { name: 'olive oil', quantity: 1, unit: 'tbsp' },
  ],
  '8': [
    { name: 'tomato', quantity: 2, unit: '' },
    { name: 'mozzarella', quantity: 4, unit: 'oz' },
    { name: 'basil', quantity: 0.25, unit: 'cup' },
    { name: 'olive oil', quantity: 1, unit: 'tbsp' },
  ],
  '9': [
    { name: 'hummus', quantity: 1, unit: 'cup' },
    { name: 'carrot', quantity: 3, unit: '' },
    { name: 'cucumber', quantity: 1, unit: '' },
    { name: 'bell pepper', quantity: 1, unit: '' },
  ],
  '10': [
    { name: 'oats', quantity: 1, unit: 'cup' },
    { name: 'milk', quantity: 1, unit: 'cup' },
    { name: 'berries', quantity: 0.5, unit: 'cup' },
    { name: 'honey', quantity: 1, unit: 'tbsp' },
  ],
  '11': [
    { name: 'beef', quantity: 1, unit: 'lb' },
    { name: 'broccoli', quantity: 2, unit: 'cup' },
    { name: 'soy sauce', quantity: 2, unit: 'tbsp' },
    { name: 'rice', quantity: 1, unit: 'cup' },
  ],
  '12': [
    { name: 'rice', quantity: 1, unit: 'cup' },
    { name: 'mushroom', quantity: 2, unit: 'cup' },
    { name: 'parmesan', quantity: 0.5, unit: 'cup' },
    { name: 'vegetable broth', quantity: 3, unit: 'cup' },
  ],
  '13': [
    { name: 'bread', quantity: 2, unit: 'slice' },
    { name: 'avocado', quantity: 1, unit: '' },
    { name: 'olive oil', quantity: 1, unit: 'tbsp' },
  ],
  '14': [
    { name: 'apple', quantity: 1, unit: '' },
    { name: 'peanut butter', quantity: 2, unit: 'tbsp' },
  ],
  '15': [
    { name: 'ground turkey', quantity: 1, unit: 'lb' },
    { name: 'kidney beans', quantity: 1, unit: 'cup' },
    { name: 'tomato', quantity: 2, unit: 'cup' },
    { name: 'onion', quantity: 1, unit: '' },
  ],
  '16': [
    { name: 'tortillas', quantity: 2, unit: '' },
    { name: 'cheese', quantity: 1, unit: 'cup' },
  ],
  '17': [
    { name: 'tofu', quantity: 1, unit: 'lb' },
    { name: 'broccoli', quantity: 1, unit: 'cup' },
    { name: 'soy sauce', quantity: 2, unit: 'tbsp' },
    { name: 'rice', quantity: 1, unit: 'cup' },
  ],
  '18': [
    { name: 'nuts', quantity: 1, unit: 'cup' },
    { name: 'raisins', quantity: 0.5, unit: 'cup' },
    { name: 'chocolate chips', quantity: 0.5, unit: 'cup' },
  ],
  '19': [
    { name: 'sweet potato', quantity: 2, unit: '' },
    { name: 'black beans', quantity: 1, unit: 'cup' },
    { name: 'olive oil', quantity: 1, unit: 'tbsp' },
  ],
  '20': [
    { name: 'edamame', quantity: 2, unit: 'cup' },
    { name: 'salt', quantity: 1, unit: 'tsp' },
  ],
}
