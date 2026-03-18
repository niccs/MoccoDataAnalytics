# Database Schema (Postgres)

## 1. Search Cache Table (`clients_search`)

_Purpose: Powers the TanStack Table and real-time search (<50ms)._

- `id`: UUID (Primary Key)
- `name`: VARCHAR(255)
- `business_type`: VARCHAR(50)
- `priority`: VARCHAR(10) (P1, P2, P3) — sales prioritisation tier

  | Tier | Wallet Share | Upside | Meaning |
  |------|-------------|--------|---------|
  | P1   | Low (~8–25%)  | High ($10k+) | Moco barely has a foot in the door — highest growth potential, most rep attention |
  | P2   | Medium (~28–55%) | Medium ($4k–$8k) | Moderate opportunity — worth a visit |
  | P3   | High (~60–80%) | Low (<$3k) | Already buying most spend via Moco — little room left to grow |

  In this POC, priority is manually assigned in `seed.ts`. In production it would be computed from wallet share + upside thresholds or an ML model.
- `moco_wallet_share`: INTEGER (0-100)
- `upside_value`: DECIMAL
- `ingredients_flat`: TEXT — comma-joined ingredient names (full-text search target)
- `top_gaps`: TEXT — top 2 gap SKU names, comma-joined
- `gap_count`: INTEGER — total number of gap SKUs
- `lat`: FLOAT — client latitude (Victorian suburb coordinate)
- `lng`: FLOAT — client longitude (Victorian suburb coordinate)

## 2. Mock Warehouse Table (`warehouse_details`)

_Purpose: Stores the high-density "41 data points" (Simulated 1.5s latency)._

- `client_id`: UUID (Foreign Key)
- `menu_ingredients`: JSONB (List of menu items + ingredients)
- `sku_gaps`: JSONB (Moco vs Non-Moco SKU analysis)
- `purchase_trends`: JSONB (Historical spend data)
- `operational_data`: JSONB (Busyness, hours, capacity, etc.)
- `competitor_intel`: JSONB (News, ads, local openings)

## 3. Jobs Table (`adhoc_jobs`)

_Purpose: Tracks ad-hoc LLM scraping status._

- `id`: UUID
- `client_id`: UUID
- `status`: VARCHAR(20) (PENDING, RUNNING, COMPLETED, FAILED)
- `progress`: INTEGER (0-100)
