// Maps each ingredient to a grocery-store category so the shopping list can be
// grouped like a real store layout. Keyed by normalized (lowercase) name.
// Anything not listed falls back to "Other".

export type Category =
  | 'Produce'
  | 'Protein'
  | 'Dairy'
  | 'Grains'
  | 'Pantry'
  | 'Other'

// Order the sections appear in on the list.
export const CATEGORY_ORDER: Category[] = [
  'Produce',
  'Protein',
  'Dairy',
  'Grains',
  'Pantry',
  'Other',
]

export const INGREDIENT_CATEGORY: Record<string, Category> = {
  // Produce
  'bell pepper': 'Produce',
  spinach: 'Produce',
  carrot: 'Produce',
  onion: 'Produce',
  berries: 'Produce',
  avocado: 'Produce',
  lemon: 'Produce',
  tomato: 'Produce',
  basil: 'Produce',
  cucumber: 'Produce',
  broccoli: 'Produce',
  mushroom: 'Produce',
  apple: 'Produce',
  'sweet potato': 'Produce',
  banana: 'Produce',
  peas: 'Produce',

  // Protein
  chicken: 'Protein',
  eggs: 'Protein',
  lentils: 'Protein',
  'black beans': 'Protein',
  chickpeas: 'Protein',
  salmon: 'Protein',
  beef: 'Protein',
  'ground turkey': 'Protein',
  'kidney beans': 'Protein',
  tofu: 'Protein',
  edamame: 'Protein',

  // Dairy
  milk: 'Dairy',
  cheese: 'Dairy',
  'greek yogurt': 'Dairy',
  mozzarella: 'Dairy',
  parmesan: 'Dairy',
  butter: 'Dairy',

  // Grains
  rice: 'Grains',
  tortillas: 'Grains',
  granola: 'Grains',
  oats: 'Grains',
  bread: 'Grains',
  pasta: 'Grains',

  // Pantry
  'soy sauce': 'Pantry',
  'vegetable broth': 'Pantry',
  salsa: 'Pantry',
  'coconut milk': 'Pantry',
  'curry paste': 'Pantry',
  'olive oil': 'Pantry',
  honey: 'Pantry',
  'peanut butter': 'Pantry',
  raisins: 'Pantry',
  'chocolate chips': 'Pantry',
  salt: 'Pantry',
  nuts: 'Pantry',
  hummus: 'Pantry',
}
