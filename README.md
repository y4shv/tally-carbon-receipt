# Tally: your groceries, priced in carbon

**Live:** https://tally-carbon-receipt.vercel.app

Snap a photo of a supermarket receipt. Tally reprints it line by line in **kilograms of CO2e**, shows where the footprint really comes from, and suggests realistic swaps. Tick a swap and the receipt reprints with the new total.

![Tally: a carbon receipt on a yellow shelf-tag background, with the basket total and swaps you can toggle](docs/tally-light.png)

## Why

Most people's guesses about food emissions are wrong in both directions. They worry about the plastic tray and ignore the 500 g of beef inside it, which can be 40% of the whole basket. Carbon labels barely exist, but receipts do. Tally turns the receipt you already have into the carbon label nobody printed.

## What it does

- **Reads real receipts.** Claude's vision reads the photo, decodes cryptic till abbreviations (`BF MNCE 5%` becomes beef mince), works out quantities from pack sizes or prices, and skips totals, VAT and bag charges.
- **Prices every line in carbon.** Each item gets an estimated kg CO2e using lifecycle factors anchored to Poore & Nemecek (2018), via Our World in Data. Each line has a heat bar, so the heavy hitters jump out.
- **Suggests swaps that people would actually make.** Swaps are only offered when they save at least 30% and fill the same role in a meal; "buy a smaller block of cheese" counts. Tick one and the receipt strikes the line through and reprints the swap in green.
- **Makes the numbers make sense.** Results are translated into car-km, phone charges and tree-months, plus a breakdown by category and a "what if this were every week" yearly projection.
- **Tracks your weeks.** History stays in your browser (localStorage) and shows what you bought against what your swaps saved. Receipt photos are never stored.

## How it was built with Claude

- **Claude Code** built the app end to end. That covers the Next.js structure, the receipt component, the offline estimator and the visual design (the till receipt and shelf-edge tag idea came from a design pass with the frontend-design skill). Claude Code also checked the layout with headless-Chrome screenshots in light and dark mode.
- **Claude API (Claude Opus 5.5)** does the hard part in one multimodal call (`POST /api/analyze`). It receives a receipt image (downscaled in the browser first) or a typed list, and returns typed JSON: store, items, category, kg CO2e, an optional swap and a one-line tip. The call uses **structured outputs** (`output_config.format` with a Zod schema via `betaZodOutputFormat`) and **server-side fallbacks** (`fallbacks: "default"`). The system prompt gives Claude reference emission factors and rules for quantities, non-product lines and swaps.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

Tally calls Claude when credentials are available. Run `ant auth login` once, or set `ANTHROPIC_API_KEY` in `.env.local` (see `.env.example`).

**No key? It still works.** Without credentials, Tally uses a built-in estimator with about 40 emission factors and a quantity parser that understands lines like "500g", "4 pints", "x12" and "2 x 400g". Typed lists and the three sample baskets work fully. Reading photos needs Claude.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · `@anthropic-ai/sdk` · Zod

```
app/
  page.tsx              aisle: receipt, price tag, equivalents, swaps, history
  api/analyze/route.ts  receipt photo or list → priced items (Claude, vision)
  api/status/route.ts   live vs demo check (Models API, no tokens)
components/
  Receipt.tsx           the printed receipt, with swaps and a seeded barcode
lib/
  claude.ts             structured, multimodal call with fallbacks
  prompts.ts            the carbon accountant's instructions
  estimate.ts           offline factors, quantity parser, sample baskets
  types.ts              schema shared by server and UI
```

## Accuracy

Every figure is an estimate. Real emissions depend on the farm, the origin and the season, so read each number as roughly ±30%. Equivalents use 0.17 kg CO2e per car-km, 8.3 g per phone charge and 22 kg absorbed per tree per year.

## Licence

MIT
