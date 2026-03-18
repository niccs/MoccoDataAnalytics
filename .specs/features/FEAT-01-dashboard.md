# FEAT-01 — Sales Executive Dashboard

## Overview
The dashboard (`/`) is the landing page for a sales rep. It is **persona-specific** — heading, notification feed, and focus summary all reflect the active rep's identity (see FEAT-11 for persona architecture). The main content is two TanStack Tables (top 10 leads + all remaining clients), three analytics/persona cards, and a full territory map. All data comes from the fast `clients_search` table — no warehouse latency.

> **Note:** The old standalone Client List page (FEAT-02) has been merged into this dashboard. The `/clients` route is deprecated.

---

## Status: Complete (v3 — persona-aware + dual client tables)

- v1 — KPI cards + 5-row leads table + 3 Recharts charts
- v2 — Territory Map added (react-leaflet)
- v3 — Persona heading, two TanStack Tables (top 10 leads + paginated all-clients), charts updated (Donut + Notification Feed card + Today's Focus card). KPI cards removed.

---

## Key Files

| File | Role |
|---|---|
| `client/src/pages/DashboardPage.tsx` | Entire dashboard component |
| `client/src/api/clients.ts` | `searchClients("","","")` — fetches all clients |
| `client/src/hooks/useClients.ts` | `useQuery` wrapper |
| `client/src/router.ts` | Route: `path: "/"` mapped to `DashboardPage` |
| `client/src/personas.ts` | Persona definitions (see FEAT-11) |
| `client/src/hooks/usePersona.ts` | Auth stub returning active `Persona` (see FEAT-11) |

---

## Data Source

- **API call:** `GET /api/clients/search` (no filters — returns all clients)
- **Query key:** `["clients", "", "", ""]`
- **Latency target:** <50ms (fast path only)
- All tables, charts, and map dots are computed client-side from the full result set.

---

## Layout Structure

```
┌─────────────────────────────────────────────────────────┐
│  Felicity                  ← persona.name (text-2xl bold)
│  SE — Gold Coast North     ← persona.role + territory
├─────────────────────────────────────────────────────────┤
│  Active Leads Pipeline  (top 10 by upside, sortable)    │
│  Client Name | Moco Spend $ | Basket % | Total Spend $  │
│  Addressable $ | Addressable % | Non-Addressable $      │
│  Upsell $ | Monthly Avg $ | Busyness %                  │
├─────────────────────────────────────────────────────────┤
│  All Existing Clients  (remaining, paginated 15/page)   │
│  ← same columns · pagination controls ← Previous / Next→│
├──────────────────┬──────────────────┬───────────────────┤
│ Patch Overview   │ Daily            │ Today's Focus     │
│ (Donut)          │ Notification     │ P1 count · top opp│
│                  │ Feed (persona)   │ · territory gaps  │
├─────────────────────────────────────────────────────────┤
│  Territory Map (full width, 420px tall)                 │
│  Center: Gold Coast [-28.003, 153.426] zoom 13          │
│  P1=red · P2=amber · P3=slate · click → client detail   │
└─────────────────────────────────────────────────────────┘
```

---

## LeadRow — Computed Client Model

Both tables derive their rows from `ClientSearchResult` via `computeLeadRow()` in `DashboardPage.tsx`.

```ts
interface LeadRow {
  id: string;
  name: string;
  priority: string;
  mocoCurrentSpend: number;    // $ = totalClientSpend × (walletPct / 100)
  mocoBasketPct: number;       // % = moco_wallet_share
  totalClientSpend: number;    // $ = upside_value × 5
  mocoAddressable: number;     // $ = totalClientSpend × (mocoAddressablePct / 100)
  mocoAddressablePct: number;  // % = min(85, walletPct + 30)
  mocoNonAddressable: number;  // $ = totalClientSpend − mocoAddressable
  mocoUpsell: number;          // $ = upside_value
  monthlyAvg: number;          // $ = mocoCurrentSpend / 12
  busyness: number;            // % = base(P1=75, P2=52, P3=30) + (upsell % 20)
}
```

---

## Active Leads Pipeline Table

- **Data:** clients sorted by `upside_value DESC`, top 10, mapped through `computeLeadRow`
- **Sorting:** `getSortedRowModel()`, all 10 columns click-to-sort, default `mocoUpsell DESC`
- **No pagination** — fixed 10 rows
- **Row click:** navigates to `/clients/$clientId`

### Columns

| # | `accessorKey` | Header | Cell render |
|---|---|---|---|
| 1 | `name` | Client Name | Bold name + priority badge (P1=orange, P2=zinc, P3=border) |
| 2 | `mocoCurrentSpend` | Moco Spend $ | `$XX,XXX` zinc-800 |
| 3 | `mocoBasketPct` | Basket % | `XX%` zinc-800 |
| 4 | `totalClientSpend` | Total Spend $ | `$XX,XXX` zinc-800 |
| 5 | `mocoAddressable` | Addressable $ | `$XX,XXX` emerald-700 medium |
| 6 | `mocoAddressablePct` | Addressable % | `XX%` emerald-700 medium |
| 7 | `mocoNonAddressable` | Non-Addressable $ | `$XX,XXX` zinc-500 |
| 8 | `mocoUpsell` | Upsell $ | `$XX,XXX` indigo-700 semibold |
| 9 | `monthlyAvg` | Monthly Avg $ | `$XX,XXX` zinc-700 |
| 10 | `busyness` | Busyness % | `XX%` zinc-700 |

---

## All Existing Clients Table

- **Data:** clients ranked 11+ (by `upside_value DESC`), mapped through `computeLeadRow`
- **Same 10 columns** as Active Leads Pipeline, independent sort state
- **Pagination:** `getPaginationRowModel()`, page size 15
- **Controls:** `← Previous` / `Next →` + "Page X of Y · N clients"
- **Row click:** navigates to `/clients/$clientId`

---

## Charts Section (3-column grid)

### 1. Patch Overview — Donut
Static mock `CATEGORY_DATA` (Moco Patch Spend / Total Patch / Moco Market Share / Moco Addressable Patch). `innerRadius={60} outerRadius={95}`. Percentage labels rendered inside segments.

### 2. Daily Notification Feed — Persona Card
Avatar + name + role + territory from `usePersona()`. Static bullet list of AI system behaviours. See FEAT-11 for full spec.

### 3. Today's Focus — Data-Driven Card
- Red block: P1 client count (require contact today)
- Grey block: top opportunity (name + upside + top_gaps)
- Green block: total gap SKUs across all accounts

---

## Territory Map

- **Library:** `react-leaflet` + `leaflet` (OpenStreetMap — no API key)
- **Center:** Gold Coast `[-28.003, 153.426]`, zoom 13
- **Marker:** `CircleMarker` (radius 8, white border) — avoids Vite/Leaflet broken-icon issue
- **Hover:** `<LeafletTooltip>` — `"{name} — ${upside_value}"`
- **Click:** navigate to client detail
- **Scroll wheel zoom:** disabled

---

## Loading State

Two table skeletons + three chart card skeletons. All hooks called before the conditional return.

---

## Dependencies

- `@tanstack/react-query`, `@tanstack/react-router`, `@tanstack/react-table`
- `recharts` — `PieChart`, `Pie`, `Cell`, `Tooltip`
- `react-leaflet` — `MapContainer`, `TileLayer`, `CircleMarker`, `Tooltip`
- `leaflet` + `@types/leaflet`
- `shadcn/ui` — `Card`, `Skeleton`, `Table` family

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| D-01 | Replace mock `CATEGORY_DATA` with real data | Aggregate from `warehouse_details` or `menu_ingredients` |
| D-03 | Real notification feed | Activity log table; last 24h events per persona |
| D-04 | Date range filter | "Last 30 / 90 days" toggle affecting chart data |
| D-08 | Map clustering | `react-leaflet-cluster` for overlapping dots |
| D-09 | Map filter sync | Reflect priority/type filters onto map dots |
| D-10 | Export dashboard as PDF | Print/download button |
| D-11 | Quota progress bar | `(totalUpside / persona.quotaAnnual) * 100` KPI card |
| P-01 | Real auth | Swap `usePersona` internals — all consumers unaffected (see FEAT-11) |
| P-02 | Per-role lead table config | `leadsFilter` + `leadsCount` on `Persona` (see FEAT-11) |
