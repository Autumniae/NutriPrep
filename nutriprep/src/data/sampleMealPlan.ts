import type { Recipe } from '../types'

// PLACEHOLDER recipe catalog so the grocery-list UI has something to work with
// during development. This will be replaced by the real curated recipe JSON
// dataset (owned by the data layer). Ingredients deliberately overlap across
// recipes (eggs, milk, spinach, cheese, banana) so adding/removing recipes
// visibly combines quantities in the grocery list.

export const recipeCatalog: Recipe[] = [
  {
    id: 'scrambled-eggs',
    name: 'Scrambled Eggs',
    mealType: 'breakfast',
    dietaryTags: ['vegetarian', 'gluten-free', 'nut-free'],
    ingredients: [
      { name: 'eggs', quantity: 3, unit: '' },
      { name: 'butter', quantity: 1, unit: 'tbsp' },
      { name: 'milk', quantity: 0.5, unit: 'cup' },
    ],
    instructions: 'Whisk eggs with milk, cook in butter over low heat.',
  },
  {
    id: 'veggie-omelette',
    name: 'Veggie Omelette',
    mealType: 'breakfast',
    dietaryTags: ['vegetarian', 'gluten-free', 'nut-free'],
    ingredients: [
      { name: 'eggs', quantity: 2, unit: '' },
      { name: 'milk', quantity: 0.5, unit: 'cup' },
      { name: 'spinach', quantity: 1, unit: 'cup' },
      { name: 'cheese', quantity: 0.5, unit: 'cup' },
    ],
    instructions: 'Beat eggs with milk, pour into pan, add fillings, fold.',
  },
  {
    id: 'veggie-fried-rice',
    name: 'Veggie Fried Rice',
    mealType: 'dinner',
    dietaryTags: ['vegetarian', 'dairy-free', 'nut-free'],
    ingredients: [
      { name: 'rice', quantity: 2, unit: 'cup' },
      { name: 'eggs', quantity: 2, unit: '' },
      { name: 'peas', quantity: 1, unit: 'cup' },
      { name: 'soy sauce', quantity: 2, unit: 'tbsp' },
    ],
    instructions: 'Stir-fry rice with peas, push aside, scramble eggs, combine.',
  },
  {
    id: 'greek-yogurt-bowl',
    name: 'Greek Yogurt Bowl',
    mealType: 'snack',
    dietaryTags: ['vegetarian', 'gluten-free', 'nut-free'],
    ingredients: [
      { name: 'greek yogurt', quantity: 1, unit: 'cup' },
      { name: 'honey', quantity: 1, unit: 'tbsp' },
      { name: 'banana', quantity: 1, unit: '' },
    ],
    instructions: 'Top yogurt with sliced banana and a drizzle of honey.',
  },
  {
    id: 'pasta-primavera',
    name: 'Pasta Primavera',
    mealType: 'dinner',
    dietaryTags: ['vegetarian', 'nut-free'],
    ingredients: [
      { name: 'pasta', quantity: 2, unit: 'cup' },
      { name: 'spinach', quantity: 1, unit: 'cup' },
      { name: 'cheese', quantity: 0.5, unit: 'cup' },
      { name: 'olive oil', quantity: 2, unit: 'tbsp' },
    ],
    instructions: 'Cook pasta, toss with sauteed spinach, cheese, and olive oil.',
  },
  {
    id: 'peanut-butter-toast',
    name: 'Peanut Butter Toast',
    mealType: 'breakfast',
    dietaryTags: ['vegetarian', 'vegan', 'dairy-free'],
    ingredients: [
      { name: 'bread', quantity: 2, unit: 'slice' },
      { name: 'peanut butter', quantity: 2, unit: 'tbsp' },
      { name: 'banana', quantity: 1, unit: '' },
    ],
    instructions: 'Toast bread, spread peanut butter, top with banana slices.',
  },
]
