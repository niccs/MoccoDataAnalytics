Add a new client to the Moco Analytics seed data. Follow this guided workflow:

## Step 1 — Gather details
Ask the user for:
- **Name** — the business name (e.g. "Toorak Wine Bar")
- **Type** — one of: Restaurant / Pub / Café / Club / Takeaway / Bar
- **Priority** — P1 (high value, contact soon) / P2 (warm) / P3 (low priority)
- **Wallet share** — how much of their spend Moco already captures (0–100%)
- **Ingredients** — 2–5 key ingredients they use (e.g. "Duck Breast, Risotto Rice, Truffle Oil")
- **Gaps** — 2–4 products Moco could sell them but currently doesn't (e.g. "Wagyu Duck, Arborio Bulk")

If the user doesn't provide all details, ask before proceeding.

## Step 2 — Add to seed.ts
Read the file `server/seed.ts` first. Then add the new client to the `clients` array following the EXACT existing pattern:

```ts
{
  name: "<Name>",
  type: "<Type>",
  priority: "<P1|P2|P3>",
  walletShare: <number>,
  ingredients: ["<ing1>", "<ing2>", ...],
  gaps: ["<gap1>", "<gap2>", ...],
},
```

IMPORTANT: Do NOT add an `upside` field — upside is computed automatically from the gaps at seed time. The pattern in seed.ts pre-generates `gapData` with random `potentialWeeklyValue` per gap, then sets `upside_value = sum(weeklyValues) * 52` rounded to nearest $100. Do not break this linkage.

## Step 3 — Re-seed
After saving, run:
```
cd /Users/880501/Documents/nix/MoccoDataAnalytics/server && npm run seed
```
(No need to re-migrate since no schema changed.)

## Step 4 — Confirm
Tell the user the new client was added and what their computed upside value came out to (look for it in the seed output or query the DB).
