// Sample café/bistro menu for the marketing site and public playground. Prices are in USD
// and localised per region with localPrice() from marketing-regions.

export type DemoCategory = "Coffee & Tea" | "Brunch" | "Mains" | "Bakery";

export type DemoItem = {
  id: string;
  name: string;
  description: string;
  category: DemoCategory;
  usd: number;
  modifiers: string[];
  contains?: string;
};

export const DEMO_CATEGORIES: DemoCategory[] = ["Coffee & Tea", "Brunch", "Mains", "Bakery"];

export const DEMO_MENU: DemoItem[] = [
  { id: "flat-white", name: "Flat White", description: "Double ristretto, silky milk", category: "Coffee & Tea", usd: 4.8, modifiers: ["Oat milk", "Extra shot", "Decaf"] },
  { id: "masala-chai", name: "Masala Chai", description: "Slow-brewed with ginger & cardamom", category: "Coffee & Tea", usd: 3.9, modifiers: ["Oat milk", "Less sugar"] },
  { id: "iced-matcha", name: "Iced Matcha Latte", description: "Ceremonial-grade matcha over ice", category: "Coffee & Tea", usd: 5.4, modifiers: ["Oat milk", "Light ice"] },
  { id: "avo-sourdough", name: "Avocado Sourdough", description: "Smashed avo, chilli, lemon", category: "Brunch", usd: 11.5, modifiers: ["Add poached egg", "Gluten-free bread"], contains: "Gluten" },
  { id: "shakshuka", name: "Shakshuka", description: "Baked eggs, spiced tomato, flatbread", category: "Brunch", usd: 13.9, modifiers: ["Extra spicy", "Add feta"] },
  { id: "miso-ramen", name: "Spicy Miso Ramen", description: "Rich broth, ajitama egg, scallion", category: "Mains", usd: 15.5, modifiers: ["Extra spicy", "No egg", "Add chashu"] },
  { id: "smash-burger", name: "Smash Burger", description: "Double patty, pickles, house sauce", category: "Mains", usd: 16, modifiers: ["No pickles", "Add cheese", "Gluten-free bun"], contains: "Gluten, dairy" },
  { id: "halloumi-salad", name: "Grilled Halloumi Salad", description: "Charred halloumi, herbs, pomegranate", category: "Mains", usd: 13.5, modifiers: ["Dressing on the side", "Add avocado"], contains: "Dairy" },
  { id: "almond-croissant", name: "Almond Croissant", description: "Twice-baked with frangipane", category: "Bakery", usd: 4.6, modifiers: ["Warmed"], contains: "Nuts, gluten" },
  { id: "banana-bread", name: "Banana Bread", description: "Toasted, with whipped butter", category: "Bakery", usd: 4.2, modifiers: ["Toasted", "No butter"], contains: "Walnuts" },
];

export const ALLERGY_NOTES = ["No nuts", "Gluten-free", "Dairy-free", "Shellfish allergy"] as const;

export function demoItem(id: string): DemoItem {
  const item = DEMO_MENU.find((i) => i.id === id);
  if (!item) throw new Error(`Unknown demo item ${id}`);
  return item;
}
