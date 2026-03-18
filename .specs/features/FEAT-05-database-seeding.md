# FEAT-05 — Database & Seeding

## Overview
Three-table Postgres 16 schema supporting a dual-path architecture. The fast path (`clients_search`) is optimised for sub-50ms search. The slow path (`warehouse_details`) holds rich JSONB blobs representing a warehouse data pull (simulated with 1.5s delay). `adhoc_jobs` tracks async LLM scraping tasks.

---

## Status: Complete (v1)

---

## Key Files

| File | Role |
|---|---|
| `server/migrate.ts` | Creates all tables; idempotent (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) |
| `server/seed.ts` | Truncates and re-seeds 50+ Melbourne food service clients |
| `server/db.ts` | Shared `pg.Pool` singleton |
| `docker-compose.yml` | Postgres 16 container (`moco_db_poc`) |

---

## Database Connection

```
host:     localhost
port:     5432
database: moco_analytics
user:     moco_user
password: moco_password
```

`server/db.ts`:
```ts
import { Pool } from "pg";
export const pool = new Pool({
  user: "moco_user", host: "localhost",
  database: "moco_analytics", password: "moco_password", port: 5432,
});
```

---

## Schema

### `clients_search` — Fast Path Cache

```sql
CREATE TABLE IF NOT EXISTS clients_search (
  id                UUID PRIMARY KEY,
  name              VARCHAR(255) NOT NULL,
  business_type     VARCHAR(50),
  priority          VARCHAR(10),          -- P1 / P2 / P3 (static, set at seed time)
  moco_wallet_share INTEGER,              -- 0–100 percent
  upside_value      DECIMAL,              -- annual $ from gap SKUs (computed at seed)
  ingredients_flat  TEXT,                 -- comma-joined ingredient names for full-text search
  top_gaps          TEXT,                 -- top 2 gap SKU names, comma-joined
  gap_count         INTEGER,              -- total number of gap SKUs
  lat               FLOAT,               -- Victorian suburb latitude (for territory map)
  lng               FLOAT                -- Victorian suburb longitude (for territory map)
);
```

**Denormalised columns** (`ingredients_flat`, `top_gaps`, `gap_count`) exist to avoid warehouse calls for common list-view needs.

**Priority field** is static — assigned in `seed.ts` based on the rep's territory knowledge. Not derived from warehouse data.

**`lat`/`lng`** are real Victorian suburb coordinates assigned per client in `seed.ts`. Used by the Territory Map on the dashboard (`react-leaflet`).

### `warehouse_details` — Slow Path (1.5s simulated)

```sql
CREATE TABLE IF NOT EXISTS warehouse_details (
  client_id        UUID PRIMARY KEY REFERENCES clients_search(id) ON DELETE CASCADE,
  menu_ingredients JSONB,   -- IngredientRow[]
  sku_gaps         JSONB,   -- SkuGap[]
  purchase_trends  JSONB,   -- PurchaseTrends
  operational_data JSONB,   -- OperationalData
  competitor_intel JSONB    -- CompetitorIntel
);
```

### `adhoc_jobs` — LLM Scraper Job Queue

```sql
CREATE TABLE IF NOT EXISTS adhoc_jobs (
  id        UUID PRIMARY KEY,
  client_id UUID REFERENCES clients_search(id) ON DELETE CASCADE,
  status    VARCHAR(20) NOT NULL DEFAULT 'PENDING',   -- PENDING / RUNNING / COMPLETED / FAILED
  progress  INTEGER DEFAULT 0                          -- 0–100
);
```

---

## JSONB Schemas

### `menu_ingredients` → `IngredientRow[]`
```json
[
  {
    "name": "Wagyu Ribeye",
    "mocoStatus": "Can Sell",
    "usageKgPerWeek": 23,
    "weeklyValue": 640
  }
]
```
`mocoStatus` values: `"Sells Now"` | `"Can Sell"` | `"Can't Sell"`
Assignment pattern in seed: index mod 3 cycles through the three statuses.

### `sku_gaps` → `SkuGap[]`
```json
[
  {
    "sku": "Wagyu Cubes",
    "potentialMocoSku": "MOCO-SKU-123",
    "potentialWeeklyValue": 850
  }
]
```
`potentialWeeklyValue` is random (200–1400). `upside_value` in `clients_search` = `sum(potentialWeeklyValue) * 52` rounded to nearest $100.

### `purchase_trends` → `PurchaseTrends`
```json
{
  "months": ["Aug","Sep","Oct","Nov","Dec","Jan"],
  "spend": [2100, 3400, 2900, 4200, 3800, 2600],
  "categories": {
    "Protein": 2100,
    "Produce": 1400,
    "Dairy": 800,
    "Dry": 600,
    "Other": 300
  }
}
```

### `operational_data` → `OperationalData`
```json
{
  "peak": "Friday 7pm",
  "trends": "Increasing",
  "seatingCapacity": 68,
  "openDays": "Mon–Sun"
}
```

### `competitor_intel` → `CompetitorIntel`
```json
{
  "nearbyCompetitors": ["Metro Fresh Foods", "City Wholesale"],
  "recentNews": "Expanded menu in Q4 2025",
  "lastScraped": "2026-02-20"
}
```

---

## Seed Data

`server/seed.ts` seeds **50+ Melbourne food service businesses** covering:
- Business types: Restaurant, Pub, Café, Club, Takeaway, Bar
- Priorities: P1 (high value), P2 (warm), P3 (low priority)
- Suburbs: Melbourne CBD, Fitzroy, St Kilda, Richmond, Brunswick, South Yarra, Docklands, etc.
- Ingredients: actual food items matching the venue type

### Upside Calculation (critical — keep consistent)
```ts
const gapData = c.gaps.map(gap => ({
  sku: gap,
  potentialMocoSku: "MOCO-SKU-123",
  potentialWeeklyValue: Math.floor(Math.random() * 1200 + 200),  // $200–$1400/wk
}));

const upsideValue = Math.round(
  (gapData.reduce((sum, g) => sum + g.potentialWeeklyValue, 0) * 52) / 100
) * 100;
```
`upside_value` in `clients_search` = annualised gap revenue, rounded to nearest $100.
The same `gapData` is written to `warehouse_details.sku_gaps`, so the numbers always match.

### Seed Script Flow
1. `TRUNCATE TABLE warehouse_details, clients_search CASCADE` — clean slate
2. For each client: generate `gapData` → compute `upsideValue` → INSERT `clients_search` → INSERT `warehouse_details`

---

## Common Commands

```bash
# Start DB container
docker-compose up -d

# Run migration only
cd server && npm run migrate

# Run seed only
cd server && npm run seed

# Migrate + seed (fresh start)
cd server && npm run setup
```

---

## Migration Notes

`migrate.ts` uses `ADD COLUMN IF NOT EXISTS` for all columns added after initial schema:
```sql
ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS ingredients_flat TEXT;
ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS top_gaps TEXT;
ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS gap_count INTEGER;
ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS lat FLOAT;
ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS lng FLOAT;
```
This means running migrate on an existing DB is safe (no duplicate column errors). The `CREATE TABLE IF NOT EXISTS` guards handle fresh DBs.

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| ~~DB-01~~ | ~~Add `suburb` column to `clients_search`~~ | **Superseded** — `lat`/`lng` columns added instead; territory map uses coordinates directly |
| DB-02 | Add `last_contact_date DATE` | Replace mock last-contact dates on dashboard |
| DB-03 | Add `rep_id` column | Multi-rep territory support |
| DB-04 | Real SKU codes in `sku_gaps` | Replace `"MOCO-SKU-123"` with actual Moco product catalogue IDs |
| DB-05 | Add `created_at` / `updated_at` | Timestamp tracking for cache invalidation |
| DB-06 | Indexes on search columns | `CREATE INDEX ON clients_search (priority)`, `(business_type)` for faster filters |
| DB-07 | Full-text search index | `CREATE INDEX ON clients_search USING GIN (to_tsvector('english', name || ' ' || ingredients_flat))` |
| DB-08 | `notes` table | Client visit notes with `client_id FK`, `body TEXT`, `created_at` |
| DB-09 | Migrate to environment variables | Move hardcoded DB creds to `.env` + `dotenv` (dotenv is already installed) |
| DB-10 | Seed randomisation seed | Use a fixed random seed so upside values are deterministic across re-seeds |
