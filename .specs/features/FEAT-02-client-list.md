# FEAT-02 — Client List Page

## ⚠️ DEPRECATED — Merged into Dashboard (FEAT-01)

The client list concept has been absorbed into the dashboard (`/`). The dashboard now shows:
- **Active Leads Pipeline** — top 10 clients by upside (sortable TanStack Table)
- **All Existing Clients** — remaining clients, paginated (15/page), sortable TanStack Table

The `/clients` route and `ClientListPage.tsx` still exist in the codebase but are no longer the primary workspace. The spec below is preserved for historical reference.

---

## Overview (historical)
The Clients page (`/clients`) was the primary workspace for a sales rep. It showed a horizontal "Up Next" strip of the 5 highest-priority opportunities, a search/filter bar with a CSV download button, and a full scrollable TanStack Table of all clients. Supports URL-driven filter state so deep links work (e.g. from the Dashboard P1 card).

---

## Status: Deprecated (merged into FEAT-01 v3)

---

## Key Files

| File | Role |
|---|---|
| `client/src/pages/ClientListPage.tsx` | Entire page component |
| `client/src/router.ts` | Route: `path: "/clients"` with zod `validateSearch` |
| `client/src/hooks/useDebounce.ts` | 300ms debounce on search input |
| `client/src/components/PriorityBadge.tsx` | P1/P2/P3 coloured badge |
| `client/src/api/clients.ts` | `searchClients(q, priority, type)` |
| `client/src/lib/utils.ts` | `downloadCsv(filename, rows)` — CSV export utility |

---

## URL / Search Params

Route is declared with a zod schema in `router.ts`:
```ts
const clientsSearchSchema = z.object({
  priority: z.enum(["P1", "P2", "P3"]).optional(),
  type: z.string().optional(),
});
```
Page reads initial state via:
```ts
const search = useSearch({ from: "/clients" });
const [priority, setPriority] = useState<string>(search.priority ?? "all");
const [type, setType] = useState<string>(search.type ?? "all");
```
This means `/clients?priority=P1` lands with P1 pre-filtered.

---

## Data Flow

1. User types in search box → `rawSearch` state updates
2. `useDebounce(rawSearch, 300)` produces `q` after 300ms idle
3. `useQuery({ queryKey: ["clients", q, priority, type], queryFn: () => searchClients(q, priority, type) })` fires
4. API: `GET /api/clients/search?q=...&priority=...&type=...`
5. Results used for both Up Next strip and the main table

---

## Layout Structure

```
┌─────────────────────────────────────────────────────┐
│  UP NEXT                                            │
│  [Card][Card][Card][Card][Card]  ← horizontal scroll│
├─────────────────────────────────────────────────────┤
│  [Search input] [Priority ▾] [Type ▾]  N clients [Download CSV] │
├─────────────────────────────────────────────────────┤
│  Client | Type | Priority | Wallet Share | Upside   │
│  ...    | ...  | ...      | [====] XX%   | $XX,XXX  │
│  Pitch These: [SKU badge] [SKU badge] +N more       │
└─────────────────────────────────────────────────────┘
```

---

## Up Next Strip

**Formula:** `upside × (1 - walletShare/100) × priorityWeight`
```ts
const PRIORITY_WEIGHT = { P1: 3, P2: 2, P3: 1 };
function upNextScore(c) {
  return Number(c.upside_value) * (1 - c.moco_wallet_share / 100) * (PRIORITY_WEIGHT[c.priority] ?? 1);
}
const upNext = [...clients].sort((a, b) => upNextScore(b) - upNextScore(a)).slice(0, 5);
```

Each card (`w-52`, `shrink-0`) shows:
- Client name (truncated)
- Business type
- `PriorityBadge` + upside value (right-aligned)
- `"Pitch: {top_gaps}"` in blue text (if top_gaps exists)

Click → `navigate({ to: "/clients/$clientId", params: { clientId: c.id } })`

---

## Search & Filters

| Control | State var | API param | Values |
|---|---|---|---|
| `<Input>` | `rawSearch` → debounced `q` | `?q=` | free text (name or ingredient) |
| `<Select>` Priority | `priority` | `?priority=` | all / P1 / P2 / P3 |
| `<Select>` Type | `type` | `?type=` | all / Restaurant / Pub / Café / Club / Takeaway / Bar |

Client count shown right-aligned: `"{n} client{s}"`, followed by **Download CSV** button.

---

## CSV Export (CL-04 — Implemented)

**Download CSV** button appears next to the client count. Exports the current filtered result using `downloadCsv` from `client/src/lib/utils.ts`.

Exported columns: `Name`, `Type`, `Priority`, `Wallet Share %`, `Upside Value`, `Top Gaps`

```ts
downloadCsv("clients.csv", clients.map(c => ({
  Name: c.name,
  Type: c.business_type,
  Priority: c.priority,
  "Wallet Share %": c.moco_wallet_share,
  "Upside Value": c.upside_value,
  "Top Gaps": c.top_gaps ?? "",
})));
```

---

## TanStack Table Columns

```ts
columns: ColumnDef<ClientSearchResult>[]
```

| # | `accessorKey` | Header | Cell render |
|---|---|---|---|
| 1 | `name` | Client | Bold `font-medium text-zinc-900` |
| 2 | `business_type` | Type | `<Badge variant="outline">` |
| 3 | `priority` | Priority | `<PriorityBadge>` |
| 4 | `moco_wallet_share` | Wallet Share | `<Progress value={v} />` + `XX%` |
| 5 | `upside_value` | Upside | `$XX,XXX` in `text-emerald-700` |
| 6 | `top_gaps` | Pitch These | Blue badge per gap + "+N more" if `gap_count > 2` |

Table row click → navigate to client detail page.

Loading state: 8 skeleton rows × 6 skeleton cells.
Empty state: "No clients found" full-width cell.

---

## Type Definitions Used

```ts
interface ClientSearchResult {
  id: string;
  name: string;
  business_type: string;
  priority: "P1" | "P2" | "P3";
  moco_wallet_share: number;
  upside_value: number;
  ingredient_count: number | null;
  top_gaps: string | null;      // "Wagyu Cubes, Truffle Butter"
  gap_count: number | null;     // total number of gap SKUs
  lat: number | null;           // Victorian suburb latitude
  lng: number | null;           // Victorian suburb longitude
}
```

---

## Dependencies

- `@tanstack/react-query` — `useQuery`
- `@tanstack/react-router` — `useNavigate`, `useSearch`
- `@tanstack/react-table` — `useReactTable`, `getCoreRowModel`, `flexRender`, `ColumnDef`
- `../hooks/useDebounce` — debounce hook
- `../lib/utils` — `downloadCsv`
- `shadcn/ui` — `Input`, `Select`, `Progress`, `Badge`, `Card`, `Button`, `Skeleton`, `Table`
- `../components/PriorityBadge`

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| CL-01 | Column sorting | Add `getSortedRowModel()` + click-to-sort on headers (Upside, Wallet Share) |
| CL-02 | Pagination | Add `getPaginationRowModel()` + page controls — useful when client list grows beyond 50 |
| CL-03 | Column visibility toggle | "Show/hide columns" dropdown |
| ~~CL-04~~ | ~~Export to CSV~~ | **Done** — Download CSV button exports current filtered set |
| CL-05 | Persist filters in URL | Write `priority` and `type` back to URL on change (currently only reads from URL on mount) |
| CL-06 | "Last Visited" badge | Show when you last viewed a client's detail page (localStorage) |
| CL-07 | Bulk select + action | Checkbox column → "Export selected" or "Create visit plan" |
| CL-08 | Inline "Add Note" | Quick note field without navigating to detail page |
| CL-09 | Sort Up Next by different signals | Toggle between: score formula / most recently added / alphabetical |
| CL-10 | Suburb column | Add `suburb` field to seed + show in table |
