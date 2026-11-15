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

  // (keyword fallbacks below handle anything not listed here, e.g. API recipes)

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

// Keyword fallbacks for ingredients not in the exact map above (e.g. arbitrary
// recipes from the API). Checked in this order; the first category with a
// matching keyword (as a substring of the name) wins. Heuristic — not perfect,
// but far better than everything landing in "Other".
export const CATEGORY_KEYWORDS: [Category, string[]][] = [
  [
    'Dairy',
    ['milk', 'cheese', 'cream', 'butter', 'yogurt', 'yoghurt', 'mozzarella',
      'parmesan', 'cheddar', 'feta', 'ricotta', 'custard', 'ghee'],
  ],
  [
    'Protein',
    ['chicken', 'beef', 'pork', 'lamb', 'turkey', 'bacon', 'sausage', 'ham',
      'steak', 'mince', 'fish', 'salmon', 'tuna', 'cod', 'prawn', 'shrimp',
      'egg', 'tofu', 'bean', 'lentil', 'chickpea', 'almond', 'peanut',
      'cashew', 'walnut', 'nut'],
  ],
  [
    'Grains',
    ['rice', 'pasta', 'noodle', 'spaghetti', 'bread', 'flour', 'oat', 'cereal',
      'tortilla', 'bun', 'roll', 'cracker', 'couscous', 'quinoa', 'barley',
      'dough', 'breadcrumb', 'macaroni'],
  ],
  [
    'Produce',
    ['tomato', 'onion', 'garlic', 'carrot', 'spinach', 'lettuce', 'potato',
      'mushroom', 'cucumber', 'broccoli', 'celery', 'cabbage', 'lemon', 'lime',
      'apple', 'banana', 'berry', 'orange', 'avocado', 'ginger', 'basil',
      'cilantro', 'coriander', 'parsley', 'mint', 'thyme', 'scallion', 'leek',
      'zucchini', 'courgette', 'eggplant', 'aubergine', 'corn', 'pea',
      'pepper', 'chili', 'chilli', 'kale', 'shallot', 'herb', 'fruit',
      'vegetable'],
  ],
  [
    'Pantry',
    ['oil', 'vinegar', 'sauce', 'soy', 'sugar', 'salt', 'stock', 'broth',
      'paste', 'honey', 'syrup', 'jam', 'mustard', 'ketchup', 'mayonnaise',
      'powder', 'extract', 'seed', 'wine', 'water', 'baking', 'yeast',
      'cornstarch', 'cornflour', 'gelatin', 'chocolate', 'cocoa', 'vanilla',
      'cinnamon', 'cumin', 'paprika', 'curry', 'spice', 'seasoning'],
  ],
]
