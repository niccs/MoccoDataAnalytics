# FEAT-03 — Client Detail Page

## Overview
The Client Detail page (`/clients/$clientId`) gives a sales rep the full 41-point drilldown on a single client. It simulates warehouse latency (1.5s) to represent real data retrieval from a slow source. Content is split across three tabs: Ingredients & Gaps, Trends, and Intel. The page is the primary "pitch preparation" screen.

---

## Status: Complete (v1)

---

## Key Files

| File | Role |
|---|---|
| `client/src/pages/ClientDetailPage.tsx` | Entire detail page component |
| `server/routes/clients.ts` | `GET /api/clients/:id/details` — 1.5s delay + JOIN |
| `client/src/components/PriorityBadge.tsx` | Priority coloured badge |
| `client/src/components/MocoStatusBadge.tsx` | Sells Now / Can Sell / Can't Sell badge |
| `client/src/api/clients.ts` | `getClientDetail(id)` |

---

## Route

```
/clients/$clientId
```
Param extracted via:
```ts
const { clientId } = useParams({ from: "/clients/$clientId" });
```

---

## Data Flow

1. Component mounts with `clientId` from URL param
2. `useQuery({ queryKey: ["client-detail", clientId], queryFn: () => getClientDetail(clientId), staleTime: Infinity })`
3. API: `GET /api/clients/:id/details`
4. Server waits 1500ms (`setTimeout`) then JOINs `clients_search + warehouse_details`
5. Returns full `ClientDetail` object
6. While loading: skeleton UI shown
7. On load: tabs rendered with data

---

## Simulated Warehouse Latency

**Do not remove** the 1.5s delay in `server/routes/clients.ts`:
```ts
await new Promise<void>((resolve) => setTimeout(resolve, 1500));
```
This represents real warehouse behaviour. The UI uses `<Skeleton>` components during this wait to communicate loading state gracefully.

---

## Header Section

```
← Back to Clients

[Client Name]                             $XX,XXX
[Business Type badge] [Priority badge]    upside potential
                                          [======] XX% wallet
```

- Back button: `navigate({ to: "/clients" })`
- Upside in `text-emerald-700`
- Wallet share as `<Progress>` bar + percentage

---

## Tabs

### Tab 1: Ingredients & Gaps

#### Current Ingredients Table (TanStack Table)
Sorted by `mocoStatus` priority: Can Sell → Sells Now → Can't Sell

```ts
const STATUS_ORDER = { "Can Sell": 0, "Sells Now": 1, "Can't Sell": 2 };
const sortedIngredients = [...client.menu_ingredients].sort(
  (a, b) => (STATUS_ORDER[a.mocoStatus] ?? 9) - (STATUS_ORDER[b.mocoStatus] ?? 9)
);
```

Columns:
| Header | Data | Cell |
|---|---|---|
| Ingredient | `name` | Bold `text-zinc-900` |
| Total Value ($) | `weeklyValue` | `$XX,XXX` zinc-700 |
| Moco Sells ($) | `weeklyValue` if `mocoStatus === "Sells Now"` | `$XX,XXX` emerald-700, else `—` zinc-300 |
| Moco Sells (%) | computed | `100%` emerald-700 if "Sells Now", else `—` zinc-300 |
| Moco Could ($) | `weeklyValue` if `mocoStatus === "Can Sell"` | `$XX,XXX` blue-700, else `—` zinc-300 |
| Moco Can't ($) | `weeklyValue` if `mocoStatus === "Can't Sell"` | `$XX,XXX` zinc-500, else `—` zinc-300 |

Totals row at bottom (aggregated across all ingredients):
```tsx
<TableRow className="bg-zinc-50 font-semibold border-t-2 border-zinc-200">
  <TableCell>Total</TableCell>
  <TableCell className="text-zinc-700">${total}/wk</TableCell>
  <TableCell className="text-emerald-700">${sells}/wk</TableCell>
  <TableCell className="text-emerald-700">{sellsPct}%</TableCell>
  <TableCell className="text-blue-700">${could}/wk</TableCell>
  <TableCell className="text-zinc-500">${cant}/wk</TableCell>
</TableRow>
```
`sellsPct = Math.round((sells / total) * 100)` — % of total ingredient spend Moco currently captures.

#### SKU Gaps Table (TanStack Table)
Card header shows annual upside: `sku_gaps.reduce((s,g) => s + g.potentialWeeklyValue, 0) * 52`

Columns:
| Header | Data | Cell |
|---|---|---|
| SKU Gap | `sku` | Bold |
| Potential Moco SKU | `potentialMocoSku` | `<Badge variant="outline" className="font-mono">` |
| Potential Weekly $ | `potentialWeeklyValue` | `$XX,XXX` blue |
| Action | — | `<Button className="bg-blue-600">Add to Pitch</Button>` |

Totals row at bottom:
```tsx
<TableRow className="bg-zinc-50 font-semibold border-t-2 border-zinc-200">
  <TableCell>Total opportunity</TableCell>
  <TableCell />
  <TableCell className="text-blue-700">${total}/wk</TableCell>
  <TableCell />
</TableRow>
```

---

### Tab 2: Trends

Two side-by-side charts (2-col grid):

**Monthly Spend ($)** — Vertical BarChart
- X: `purchase_trends.months` (e.g. ["Aug","Sep","Oct","Nov","Dec","Jan"])
- Y: `purchase_trends.spend` (array of dollar values)
- Fill: `#10b981` (emerald)

**Spend by Category ($)** — Horizontal BarChart
- Data: `Object.entries(purchase_trends.categories)` → `[{ category, value }]`
- Categories: Protein, Produce, Dairy, Dry, Other
- Fill: `#6366f1` (indigo)

---

### Tab 3: Intel

Two side-by-side cards (2-col grid):

**Operational Data** card — key-value rows:
- Peak Time (`operational_data.peak`)
- Trend (`operational_data.trends`)
- Seating Capacity (`operational_data.seatingCapacity seats`)
- Open Days (`operational_data.openDays`)

**Competitor Intel** card:
- Nearby Competitors: `nearbyCompetitors[]` as `<Badge variant="secondary">`
- Recent News: string
- Last Scraped: date string

---

## Loading State (Skeleton)

```tsx
<div className="space-y-4">
  <button>← Back to Clients</button>
  <Skeleton className="h-10 w-64" />
  <Skeleton className="h-6 w-96" />
  <Skeleton className="h-96 w-full mt-6" />
</div>
```
Shown during the 1.5s warehouse fetch.

---

## Type Definitions

```ts
interface ClientDetail {
  id: string;
  name: string;
  business_type: string;
  priority: "P1" | "P2" | "P3";
  moco_wallet_share: number;
  upside_value: number;
  menu_ingredients: IngredientRow[];
  sku_gaps: SkuGap[];
  purchase_trends: PurchaseTrends;
  operational_data: OperationalData;
  competitor_intel: CompetitorIntel;
}

interface IngredientRow {
  name: string;
  mocoStatus: "Sells Now" | "Can Sell" | "Can't Sell";
  usageKgPerWeek: number;
  weeklyValue: number;
}

interface SkuGap {
  sku: string;
  potentialMocoSku: string;   // currently hardcoded "MOCO-SKU-123" in seed
  potentialWeeklyValue: number;
}

interface PurchaseTrends {
  months: string[];
  spend: number[];
  categories: Record<string, number>;
}

interface OperationalData {
  peak: string;
  trends: string;
  seatingCapacity: number;
  openDays: string;
}

interface CompetitorIntel {
  nearbyCompetitors: string[];
  recentNews: string;
  lastScraped: string;
}
```

---

## MocoStatusBadge Colors

```ts
"Sells Now" → bg-emerald-100 text-emerald-700 border-emerald-200
"Can Sell"  → bg-blue-100 text-blue-700 border-blue-200
"Can't Sell"→ bg-zinc-100 text-zinc-500 border-zinc-200
```

---

## Dependencies

- `@tanstack/react-query` — `useQuery`
- `@tanstack/react-router` — `useParams`, `useNavigate`
- `@tanstack/react-table` — `useReactTable`, `getCoreRowModel`, `getSortedRowModel`
- `recharts` — `BarChart`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `ResponsiveContainer`, `CartesianGrid`
- `shadcn/ui` — `Tabs`, `Table`, `Card`, `Badge`, `Skeleton`, `Progress`, `Button`
- `../components/PriorityBadge`, `../components/MocoStatusBadge`

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| CD-01 | Real SKU codes | Replace `"MOCO-SKU-123"` hardcode with actual Moco product catalogue lookup |
| CD-02 | "Add to Pitch" → Pitch Builder | Collect selected SKU gaps into a shareable PDF or email template |
| CD-03 | LLM Job trigger + polling | "Refresh Intel" button creates adhoc_job → polls every 2s via `getJob(jobId)` → updates competitor intel when COMPLETED |
| CD-04 | Notes / Activity log tab | Add a 4th tab for visit notes, call logs, follow-up reminders |
| CD-05 | Edit operational data | Let reps correct seating capacity, open days in the UI (PATCH endpoint needed) |
| CD-06 | Ingredient search | Filter the ingredients table by name |
| CD-07 | "Contact history" section | Integration with CRM or manual log entries |
| CD-08 | Map view of location | Embed a small map with the venue location |
| CD-09 | Trend chart date range | Toggle 3mo / 6mo / 12mo period |
| CD-10 | Print-friendly layout | A4 pitch sheet with key data for leaving with a client |
| CD-11 | Auth flow + cache reset | When auth is implemented, call `queryClient.clear()` on logout (manual or auto after 12h session timeout) to wipe all cached warehouse data. This ensures users never see stale data from a previous session after the nightly DB refresh. `staleTime: Infinity` is safe precisely because the session boundary acts as the cache invalidation boundary. |
