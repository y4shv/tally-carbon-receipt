import { z } from "zod";

export const CATEGORIES = [
  "red_meat",
  "poultry_pork",
  "seafood",
  "dairy_eggs",
  "plant_protein",
  "grains",
  "fruit_veg",
  "drinks",
  "snacks_sweets",
  "household",
  "other",
] as const;

export const CATEGORY_LABEL: Record<(typeof CATEGORIES)[number], string> = {
  red_meat: "Beef and lamb",
  poultry_pork: "Poultry and pork",
  seafood: "Seafood",
  dairy_eggs: "Dairy and eggs",
  plant_protein: "Plant protein",
  grains: "Grains and bread",
  fruit_veg: "Fruit and veg",
  drinks: "Drinks",
  snacks_sweets: "Snacks and sweets",
  household: "Household",
  other: "Other",
};

export const AnalysisSchema = z.object({
  store: z.string().describe("store name from the receipt, or a short description like 'Your list'"),
  items: z.array(
    z.object({
      name: z.string().describe("clean, human product name, e.g. 'Beef mince'"),
      qty: z.string().describe("estimated quantity with unit, e.g. '500 g', '2 L', '12 eggs'"),
      category: z.enum(CATEGORIES),
      kg: z.number().describe("estimated kg CO2e for this line, cradle-to-shelf, 2 decimals"),
      swap: z
        .object({
          name: z.string().describe("realistic lower-carbon alternative that fills the same role in a meal"),
          qty: z.string(),
          kg: z.number().describe("kg CO2e of the alternative"),
          why: z.string().describe("one short sentence, plain and non-preachy"),
        })
        .nullable()
        .describe("only when it saves at least 30%; null otherwise"),
    }),
  ),
  tip: z.string().describe("one specific, encouraging observation about this basket, max 25 words"),
});

export type Analysis = z.infer<typeof AnalysisSchema>;
export type Item = Analysis["items"][number];
export type Category = (typeof CATEGORIES)[number];
export type Mode = "live" | "demo";
export type Source = "sample" | "claude" | "estimate";

export interface AnalyzeResponse extends Analysis {
  mode: Mode;
  source: Source;
  notice?: string;
}
