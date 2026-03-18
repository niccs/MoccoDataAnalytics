# FEAT-09 — Real Client Data Seeding

## Overview
Replaces the 43 mock Melbourne food venues in `server/seed.ts` with real client records provided as a CSV/spreadsheet. Covers both the fast-path `clients_search` table (name, type, priority, wallet share, upside, location) and optionally the full 41-point `warehouse_details` JSONB data (ingredients, SKU gaps, spend trends, operational info, competitor intel). This brings the POC to life for actual sales rep demos using real accounts.

---

## Status: Scaffolded

---

## Key Files

| File | Role |
|---|---|
| `server/seed.ts` | Only file that changes — `clients` array (lines 12–63) and optionally the JSONB generation block (lines 80–146) |
| `server/migrate.ts` | Required only if new columns are added to either table |
| `server/routes/clients.ts` | Required only if new columns are exposed via the API |
| `client/src/api/gen/` | Auto-regenerated via `npm run generate` if API schema changes |

---

## Data Source
- Input: CSV/Excel spreadsheet provided externally (pending)
- Loaded at seed time — no API endpoint for import
- Re-seeding wipes and rebuilds both tables: `TRUNCATE TABLE warehouse_details, clients_search CASCADE`

---

## Expected CSV Columns

### Scenario A — Basic data only

| Column | Example | Notes |
|---|---|---|
| `name` | Toorak Italian | Venue name |
| `type` | Restaurant | Restaurant / Pub / Bar / Café / Club / Takeaway |
| `priority` | P1 | P1 (high upside) / P2 (warm) / P3 (mature) |
| `walletShare` | 8 | Integer %, 0–100 |
| `upside` | 28000 | Annual $ upside (optional — derived from gaps if absent) |
| `ingredients` | Wagyu Beef, Porcini | Comma-separated, 2–4 items |
| `gaps` | Black Truffle, Burrata | Comma-separated SKU gap names, 1–3 items |
| `lat` | -37.8406 | Decimal latitude |
| `lng` | 145.0124 | Decimal longitude |

If CSV column headers differ from above, they are manually remapped when writing to `seed.ts` — no code constraint on header names.

### Scenario B — Full 41-point drilldown included
Same as above, plus real values for the `warehouse_details` JSONB columns:

| JSONB Column | Shape |
|---|---|
| `menu_ingredients` | `{ name, mocoStatus, usageKgPerWeek, weeklyValue }[]` |
| `sku_gaps` | `{ sku, potentialMocoSku, potentialWeeklyValue }[]` |
| `purchase_trends` | `{ months[], spend[], categories{} }` |
| `operational_data` | `{ peak, trends, seatingCapacity, openDays }` |
| `competitor_intel` | `{ nearbyCompetitors[], recentNews, lastScraped }` |

---

## Layout / UI
No UI changes — this is a data-layer change only. The existing client list, detail, and dashboard pages consume the seeded data automatically.

---

## Implementation Notes

### Upside value rule (must stay consistent)
If Scenario A (no drilldown data), upside is derived from random gap weekly values as today:
```ts
const upsideValue = Math.round(
  (gapData.reduce((sum, g) => sum + g.potentialWeeklyValue, 0) * 52) / 100
) * 100;
```
If Scenario B, use the real `potentialWeeklyValue` from the spreadsheet instead of random.
The value written to `clients_search.upside_value` must always equal the sum from `warehouse_details.sku_gaps` × 52 — they must match.

### New columns
If the spreadsheet introduces fields with no matching DB column:
1. Add `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` to `server/migrate.ts`
2. Include the new column in the `seed.ts` INSERT statement
3. Update the `@openapi` JSDoc annotation in `server/routes/clients.ts`
4. Run `cd client && npm run generate` to regenerate `src/api/gen/types.gen.ts`
5. TypeScript will surface all affected components immediately

### Re-seeding is safe and idempotent
```bash
docker-compose up -d
cd server && npm run seed      # or: npm run setup (migrate + seed)
```

---

## Type Definitions
No new types. All types are auto-generated from the OpenAPI spec into `client/src/api/gen/types.gen.ts`. Re-run `npm run generate` after any API schema change.

---

## Dependencies
- `pg` (existing) — Postgres client
- `uuid` (existing) — UUID generation at seed time
- No new packages required

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| 09-01 | CSV parser script | `scripts/parse-csv.ts` to automate CSV → seed array conversion for future re-imports |
| 09-02 | Deterministic upside values | Use a fixed random seed so upside values are stable across re-seeds (see DB-10 in FEAT-05) |
| 09-03 | Real Moco SKU codes | Replace `"MOCO-SKU-123"` placeholder in `sku_gaps` with actual product catalogue IDs |
| 09-04 | Suburb column | Add `suburb VARCHAR` to `clients_search` for display alongside lat/lng |
