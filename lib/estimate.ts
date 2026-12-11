import type { Analysis, Category, Item } from "./types";

/*
 * Offline estimator. Factors are kg CO2e per kg (or per litre) of product,
 * rounded from the global medians in Poore & Nemecek (2018), as published by
 * Our World in Data. Real values vary a lot by farm and origin; treat as ±30%.
 */
interface Factor {
  match: RegExp;
  name: string;
  perKg: number;
  defaultKg: number;
  unit?: "L" | "eggs";
  category: Category;
  swap?: { name: string; perKg: number; qtyKg?: number; why: string };
}

export const FACTORS: Factor[] = [
  { match: /beef|steak|mince(?!.*(plant|veg|soy))|burger(?!\s*bun)|brisket/i, name: "Beef mince", perKg: 60, defaultKg: 0.5, category: "red_meat", swap: { name: "Chicken mince", perKg: 6, why: "Same bolognese, about a tenth of the emissions." } },
  { match: /lamb|mutton/i, name: "Lamb", perKg: 24, defaultKg: 0.5, category: "red_meat", swap: { name: "Chicken thighs", perKg: 6, why: "Slow-cooks just as well for a curry or tagine." } },
  { match: /prawn|shrimp/i, name: "Prawns", perKg: 12, defaultKg: 0.25, category: "seafood", swap: { name: "Mussels", perKg: 0.6, why: "Farmed mussels are among the lowest-carbon proteins there are." } },
  { match: /salmon|cod|tuna|fish|haddock/i, name: "Fish", perKg: 5, defaultKg: 0.3, category: "seafood" },
  { match: /cheddar|cheese|parmesan|mozzarella|halloumi|brie/i, name: "Cheese", perKg: 21, defaultKg: 0.25, category: "dairy_eggs", swap: { name: "Same cheese, smaller pack", perKg: 21, qtyKg: 0.6, why: "Most blocks go stale before they're finished. Buy 40% less." } },
  { match: /(?<!peanut |nut )butter/i, name: "Butter", perKg: 12, defaultKg: 0.25, category: "dairy_eggs", swap: { name: "Olive oil spread", perKg: 1.6, why: "Spreads and bakes much the same." } },
  { match: /oat milk|soy milk|almond milk|oat drink/i, name: "Oat milk", perKg: 0.9, defaultKg: 1, unit: "L", category: "plant_protein" },
  { match: /milk/i, name: "Milk", perKg: 3.2, defaultKg: 2, unit: "L", category: "dairy_eggs", swap: { name: "Oat milk", perKg: 0.9, why: "Froths well in coffee; a third of the footprint." } },
  { match: /yog(h)?urt/i, name: "Yoghurt", perKg: 2.5, defaultKg: 0.5, category: "dairy_eggs" },
  { match: /cream/i, name: "Cream", perKg: 5.6, defaultKg: 0.3, category: "dairy_eggs" },
  { match: /egg/i, name: "Eggs", perKg: 4.5, defaultKg: 0.7, unit: "eggs", category: "dairy_eggs" },
  { match: /bacon|ham|pork|sausage|chorizo/i, name: "Pork sausages", perKg: 7, defaultKg: 0.4, category: "poultry_pork", swap: { name: "Veggie sausages", perKg: 1.5, why: "Good in a bun with plenty of mustard." } },
  { match: /chicken|turkey/i, name: "Chicken", perKg: 6, defaultKg: 0.6, category: "poultry_pork", swap: { name: "Firm tofu", perKg: 3, qtyKg: 0.67, why: "Takes marinades well; works in stir-fries and curries." } },
  { match: /tofu|tempeh|seitan|plant mince|veggie/i, name: "Tofu", perKg: 3, defaultKg: 0.4, category: "plant_protein" },
  { match: /lentil|chickpea|bean|pea(s)?\b|hummus/i, name: "Pulses", perKg: 1, defaultKg: 0.4, category: "plant_protein" },
  { match: /nut|almond|peanut/i, name: "Nuts", perKg: 0.4, defaultKg: 0.2, category: "plant_protein" },
  { match: /rice/i, name: "Rice", perKg: 4, defaultKg: 1, category: "grains", swap: { name: "Bulgur wheat", perKg: 1.4, why: "Paddy rice releases methane; bulgur avoids that and cooks in 10 minutes." } },
  { match: /pasta|spaghetti|penne|noodle/i, name: "Pasta", perKg: 1.5, defaultKg: 0.5, category: "grains" },
  { match: /bread|loaf|sourdough|buns?\b|bagel|wrap|tortilla/i, name: "Bread", perKg: 1.6, defaultKg: 0.8, category: "grains" },
  { match: /oats|porridge|cereal|granola|flour/i, name: "Oats", perKg: 1.6, defaultKg: 0.5, category: "grains" },
  { match: /chocolate|cocoa/i, name: "Chocolate", perKg: 19, defaultKg: 0.1, category: "snacks_sweets" },
  { match: /coffee/i, name: "Coffee", perKg: 17, defaultKg: 0.25, category: "drinks" },
  { match: /tea\b|teabag/i, name: "Tea", perKg: 1.9, defaultKg: 0.25, category: "drinks" },
  { match: /wine/i, name: "Wine", perKg: 1.8, defaultKg: 0.75, unit: "L", category: "drinks" },
  { match: /beer|lager|cider/i, name: "Beer", perKg: 1, defaultKg: 2, unit: "L", category: "drinks" },
  { match: /cola|soda|juice|lemonade|water/i, name: "Soft drinks", perKg: 0.4, defaultKg: 2, unit: "L", category: "drinks" },
  { match: /crisp|chips|biscuit|cookie|cake|sweets|candy/i, name: "Snacks", perKg: 2.5, defaultKg: 0.2, category: "snacks_sweets" },
  { match: /pizza/i, name: "Frozen pizza", perKg: 4, defaultKg: 0.4, category: "other" },
  { match: /olive oil|oil/i, name: "Olive oil", perKg: 5.4, defaultKg: 0.5, unit: "L", category: "other" },
  { match: /sugar|honey|jam/i, name: "Sugar", perKg: 2, defaultKg: 1, category: "snacks_sweets" },
  { match: /tomato/i, name: "Tomatoes", perKg: 2.1, defaultKg: 0.5, category: "fruit_veg" },
  { match: /berr|strawberr|raspberr|blueberr/i, name: "Berries", perKg: 1.5, defaultKg: 0.3, category: "fruit_veg" },
  { match: /avocado/i, name: "Avocados", perKg: 1.3, defaultKg: 0.5, category: "fruit_veg" },
  { match: /banana/i, name: "Bananas", perKg: 0.9, defaultKg: 1, category: "fruit_veg" },
  { match: /apple|pear|orange|lemon|lime|grape|citrus/i, name: "Fruit", perKg: 0.4, defaultKg: 1, category: "fruit_veg" },
  { match: /potato/i, name: "Potatoes", perKg: 0.5, defaultKg: 2, category: "fruit_veg" },
  { match: /corn|onion|carrot|broccoli|lettuce|spinach|pepper|cabbage|courgette|cucumber|mushroom|garlic|veg|salad|kale/i, name: "Vegetables", perKg: 0.5, defaultKg: 0.5, category: "fruit_veg" },
  { match: /soap|detergent|toilet|paper|bin bag|kitchen roll|shampoo|toothpaste|washing/i, name: "Household", perKg: 2, defaultKg: 0.5, category: "household" },
];

const round = (n: number) => Math.round(n * 100) / 100;

function fmtQty(kg: number, unit?: Factor["unit"]): string {
  if (unit === "eggs") return `${Math.max(1, Math.round(kg / 0.06))} eggs`;
  if (unit === "L") return kg < 1 ? `${Math.round(kg * 1000)} ml` : `${round(kg)} L`;
  return kg < 1 ? `${Math.round(kg * 1000)} g` : `${round(kg)} kg`;
}

/** Read a quantity out of a free-text line: "500g", "1.5 kg", "4 pints", "x12", "6 pack", "2 x". */
function parseQty(line: string, f: Factor): number {
  const l = line.toLowerCase();
  let mult = 1;
  const times = l.match(/(?:^|\s)(\d+)\s*(?:x|×)\s|(?:x|×)\s*(\d+)(?!\s*(?:g|kg|ml|l)\b)/);
  const m = (re: RegExp) => l.match(re);
  let kg: number | null = null;
  let r;
  if ((r = m(/(\d+(?:\.\d+)?)\s*kg\b/))) kg = parseFloat(r[1]);
  else if ((r = m(/(\d+(?:\.\d+)?)\s*g\b/))) kg = parseFloat(r[1]) / 1000;
  else if ((r = m(/(\d+(?:\.\d+)?)\s*(?:l|litre|liter)s?\b/))) kg = parseFloat(r[1]);
  else if ((r = m(/(\d+(?:\.\d+)?)\s*ml\b/))) kg = parseFloat(r[1]) / 1000;
  else if ((r = m(/(\d+(?:\.\d+)?)\s*pints?\b/))) kg = parseFloat(r[1]) * 0.568;
  if (f.unit === "eggs") {
    const n = m(/(\d+)\s*(?:eggs?|pack|x)|(?:x|×)\s*(\d+)/);
    if (n) return (parseInt(n[1] ?? n[2], 10) || 12) * 0.06;
  }
  if (times) mult = parseInt(times[1] ?? times[2], 10) || 1;
  if (kg === null) {
    const pack = m(/(\d+)\s*(?:pack|pk|cans?|bottles?)/);
    if (pack && f.unit === "L") kg = parseInt(pack[1], 10) * 0.33;
  }
  return (kg ?? f.defaultKg) * mult;
}

function titleCase(s: string) {
  return s.replace(/\s+/g, " ").trim().replace(/^\w/, (c) => c.toUpperCase());
}

export function estimateLine(line: string): Item | null {
  const clean = line.replace(/[£$€]\s*\d+(?:[.,]\d{2})?/g, "").replace(/\s{2,}/g, " ").trim();
  if (clean.length < 2) return null;
  const f = FACTORS.find((x) => x.match.test(clean));
  const fac: Factor = f ?? { match: /./, name: "Item", perKg: 2, defaultKg: 0.5, category: "other" };
  const qkg = parseQty(clean, fac);
  const name = titleCase(clean.replace(/\b\d+(?:\.\d+)?\s*(?:kg|g|ml|l|litres?|pints?|pack|pk|x|×|eggs?|cans?|bottles?)\b/gi, "").replace(/\s(?:x|×)\s*\d+|\b\d+\s*(?:x|×)\s/gi, "").replace(/[,\-–]+$/, "")) || fac.name;
  const kg = round(qkg * fac.perKg);
  let swap: Item["swap"] = null;
  if (f?.swap) {
    const sq = qkg * (f.swap.qtyKg ?? 1);
    const skg = round(sq * f.swap.perKg);
    if (skg <= kg * 0.7) swap = { name: f.swap.name, qty: fmtQty(sq, fac.unit), kg: skg, why: f.swap.why };
  }
  return { name, qty: fmtQty(qkg, fac.unit), category: fac.category, kg, swap };
}

export function estimateList(text: string, store = "Your list"): Analysis {
  const items = text
    .split(/\n|;/)
    .map((l) => estimateLine(l))
    .filter((x): x is Item => x !== null);
  const top = [...items].sort((a, b) => b.kg - a.kg)[0];
  const total = items.reduce((s, i) => s + i.kg, 0);
  const tip = top
    ? `${top.name} is ${Math.round((top.kg / Math.max(total, 0.01)) * 100)}% of this basket on its own, so that's the one swap that moves the needle.`
    : "Add a few items to see their footprint.";
  return { store, items, tip };
}

export const SAMPLES: { key: string; label: string; store: string; text: string }[] = [
  {
    key: "weekly",
    label: "Weekly shop",
    store: "Greenway Market",
    text: `Beef mince 500g
Chicken thighs 1kg
Mature cheddar 400g
Semi-skimmed milk 4 pints
Free range eggs x12
Sourdough loaf 800g
Basmati rice 1kg
Bananas 1kg
Broccoli 400g
Cherry tomatoes 250g
Penne pasta 500g
Salted butter 250g
Dark chocolate 100g
Ground coffee 227g
Red lentils 500g`,
  },
  {
    key: "bbq",
    label: "Barbecue",
    store: "Greenway Market",
    text: `Beef burgers 4 pack 454g
Pork sausages 6 pack 400g
Lamb kofta 400g
King prawns 300g
Halloumi 250g
Burger buns 6 pack 300g
Corn on the cob 4 pack 800g
Lager 12 cans
Cola 2L
Mixed salad 200g
Crisps 150g`,
  },
  {
    key: "plant",
    label: "Plant-based",
    store: "Greenway Market",
    text: `Firm tofu 400g
Chickpeas 2 x 400g
Oat milk 2L
Wholemeal bread 800g
Porridge oats 1kg
Spinach 250g
Sweet potatoes 1kg
Red peppers 3 pack 500g
Peanut butter 340g
Bananas 1kg
Frozen berries 500g
Brown rice 1kg
Dark chocolate 100g`,
  },
];
