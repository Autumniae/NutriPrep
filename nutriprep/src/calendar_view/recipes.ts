export type Tag = "dairy-free" | "gluten-free" | "vegan" | "vegetarian" | "snack";

export type Recipe = {
    id: string;
    name: string;
    tags: Tag[]; // only the five allowed diet tags
};

export const RECIPES: Recipe[] = [
    { id: "1", name: "Chicken stir fry", tags: ["dairy-free"] },
    { id: "2", name: "Veggie omelette", tags: ["vegetarian", "gluten-free"] },
    { id: "3", name: "Lentil soup", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free"] },
    { id: "4", name: "Greek yogurt parfait", tags: ["vegetarian", "snack"] },
    { id: "5", name: "Black bean tacos", tags: ["vegan", "vegetarian", "dairy-free"] },
    { id: "6", name: "Chickpea curry", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free"] },
    { id: "7", name: "Grilled salmon with rice", tags: ["dairy-free", "gluten-free"] },
    { id: "8", name: "Caprese salad", tags: ["vegetarian", "gluten-free"] },
    { id: "9", name: "Hummus and veggie sticks", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free", "snack"] },
    { id: "10", name: "Overnight oats with berries", tags: ["vegetarian"] },
    { id: "11", name: "Beef and broccoli", tags: ["dairy-free"] },
    { id: "12", name: "Mushroom risotto", tags: ["vegetarian", "gluten-free"] },
    { id: "13", name: "Avocado toast", tags: ["vegan", "vegetarian", "dairy-free"] },
    { id: "14", name: "Apple slices with peanut butter", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free", "snack"] },
    { id: "15", name: "Turkey chili", tags: ["dairy-free", "gluten-free"] },
    { id: "16", name: "Cheese quesadilla", tags: ["vegetarian"] },
    { id: "17", name: "Tofu veggie stir fry", tags: ["vegan", "vegetarian", "dairy-free"] },
    { id: "18", name: "Trail mix", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free", "snack"] },
    { id: "19", name: "Baked sweet potato with black beans", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free"] },
    { id: "20", name: "Edamame with sea salt", tags: ["vegan", "vegetarian", "dairy-free", "gluten-free", "snack"] },
];