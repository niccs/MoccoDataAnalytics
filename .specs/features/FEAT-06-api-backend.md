# FEAT-06 — API & Backend

## Overview
Express 5 API server running on port 3001. Three routes serve the frontend: client search (fast path), client detail (slow path with 1.5s simulated warehouse latency), and job status polling. CORS is configured for the Vite dev server on port 5173.

---

## Status: Complete (v2 — OpenAPI spec + hey-api type generation added)

---

## Key Files

| File | Role |
|---|---|
| `server/index.ts` | Express app bootstrap — CORS, JSON, router mounts, Swagger UI, listen |
| `server/db.ts` | Shared `pg.Pool` singleton |
| `server/routes/clients.ts` | `/api/clients/search` and `/api/clients/:id/details` + OpenAPI JSDoc |
| `server/routes/jobs.ts` | `/api/jobs/:id` + OpenAPI JSDoc |
| `server/package.json` | `npm run dev` → `tsx watch` |
| `client/openapi-ts.config.ts` | hey-api generator config — reads `/api/docs.json`, outputs to `src/api/gen/` |
| `client/src/api/gen/types.gen.ts` | **AUTO-GENERATED** — all TypeScript types (never edit by hand) |
| `client/src/api/clients.ts` | Axios wrappers — imports types from `./gen/types.gen` |
| `client/src/types.ts` | Re-export shim — pages import from here, shim points to `./api/gen/types.gen` |

---

## Starting the Server

```bash
cd server && npm run dev
# → tsx watch index.ts
# → Moco API running on http://localhost:3001
```

---

## `server/index.ts`

```ts
import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";
import clientsRouter from "./routes/clients.ts";
import jobsRouter from "./routes/jobs.ts";

const swaggerSpec = swaggerJsdoc({
  definition: { openapi: "3.0.3", info: { title: "Moco Analytics API", version: "1.0.0" } },
  apis: ["./routes/*.ts"],
});

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());
app.use("/api/clients", clientsRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/api/docs.json", (_req, res) => res.json(swaggerSpec));
app.listen(3001, () => console.log("Moco API running on http://localhost:3001"));
```

**OpenAPI endpoints:**
| URL | Description |
|---|---|
| `GET /api/docs` | Interactive Swagger UI |
| `GET /api/docs.json` | Raw OpenAPI 3.0.3 JSON spec (used by the type generator) |

---

## OpenAPI Annotations

All OpenAPI schema definitions live as `@openapi` JSDoc comments in `server/routes/*.ts`. Each route file contributes named schemas to `components/schemas`.

**Named schemas** (all with `required` arrays so generated types are non-optional):
| Schema | File | Fields |
|---|---|---|
| `ClientSearchResult` | `routes/clients.ts` | id, name, business_type, priority, moco_wallet_share, upside_value, top_gaps†, gap_count†, ingredient_count†, lat†, lng† |
| `ClientDetail` | `routes/clients.ts` | id, name, business_type, priority + all JSONB refs |
| `IngredientRow` | `routes/clients.ts` | name, mocoStatus, usageKgPerWeek, weeklyValue |
| `SkuGap` | `routes/clients.ts` | sku, potentialMocoSku, potentialWeeklyValue |
| `PurchaseTrends` | `routes/clients.ts` | months, spend, categories |
| `OperationalData` | `routes/clients.ts` | peak, trends, seatingCapacity, openDays |
| `CompetitorIntel` | `routes/clients.ts` | nearbyCompetitors, recentNews, lastScraped |
| `Job` | `routes/jobs.ts` | id, client_id, status, progress |

† Optional/nullable — not in `required` array.

`ClientDetail` references nested schemas via `$ref` (e.g. `$ref: '#/components/schemas/IngredientRow'`), so hey-api generates them as named TypeScript types rather than anonymous inline objects.

---

## Type Generation (`@hey-api/openapi-ts`)

```bash
# Requires server running at localhost:3001
cd client && npm run generate
```

Config: `client/openapi-ts.config.ts`
```ts
export default defineConfig({
  input: "http://localhost:3001/api/docs.json",
  output: { path: "src/api/gen", format: "prettier" },
  plugins: ["@hey-api/typescript"],
});
```

**Output files** (auto-generated, never edit):
- `client/src/api/gen/types.gen.ts` — all 8 named TypeScript types + request/response shapes
- `client/src/api/gen/index.ts` — barrel re-export

**Import chain:**
```
pages → import from "../types"
         types.ts  → re-exports from "./api/gen/types.gen"
                      types.gen.ts ← generated from OpenAPI spec
```

**Workflow for adding a new field:**
1. Add the field to the relevant `@openapi` JSDoc in `server/routes/*.ts`
2. The server picks up the change automatically (`tsx watch` restarts on file save)
3. `cd client && npm run generate`
4. TypeScript compiler immediately surfaces all pages that need updating

---

---

## Endpoints

### `GET /api/clients/search` — Fast Path

**Purpose:** Powers the Client List table and Dashboard KPIs.
**Target latency:** <50ms

**Query params:**
| Param | Type | Description |
|---|---|---|
| `q` | string | Free text — matches `name` or `ingredients_flat` via ILIKE |
| `priority` | string | `P1` / `P2` / `P3` or empty for all |
| `type` | string | Business type or empty for all |

**SQL:**
```sql
SELECT id, name, business_type, priority, moco_wallet_share, upside_value,
       top_gaps, gap_count,
       array_length(string_to_array(ingredients_flat, ','), 1) AS ingredient_count
FROM clients_search
WHERE ($1::text IS NULL OR name ILIKE $1 OR ingredients_flat ILIKE $1)
  AND ($2 = '' OR priority = $2)
  AND ($3 = '' OR business_type = $3)
ORDER BY upside_value DESC
```
Params: `[search, priority, type]` where `search = q ? '%${q}%' : null`

**Response:** `ClientSearchResult[]` (canonical type in `client/src/api/gen/types.gen.ts`)
```ts
type ClientSearchResult = {
  id: string;
  name: string;
  business_type: string;
  priority: "P1" | "P2" | "P3";
  moco_wallet_share: number;
  upside_value: number;
  top_gaps?: string | null;
  gap_count?: number | null;
  ingredient_count?: number | null;
  lat?: number | null;
  lng?: number | null;
}
```

---

### `GET /api/clients/:id/details` — Slow Path

**Purpose:** Full 41-point drilldown for the Client Detail page.
**Simulated latency:** 1500ms (`setTimeout`) — **do not remove**.

**Path param:** `id` — UUID of the client

**SQL:**
```sql
SELECT cs.id, cs.name, cs.business_type, cs.priority, cs.moco_wallet_share, cs.upside_value,
       wd.menu_ingredients, wd.sku_gaps, wd.purchase_trends, wd.operational_data, wd.competitor_intel
FROM clients_search cs
JOIN warehouse_details wd ON wd.client_id = cs.id
WHERE cs.id = $1
```

**Response:** `ClientDetail` (all JSONB fields parsed by pg driver automatically)

**Error:** `404 { error: "Client not found" }` if no row found.

---

### `GET /api/jobs/:id` — Job Status

**Purpose:** Polled by frontend to track LLM scraping jobs.
**Target latency:** fast (<20ms)

**Path param:** `id` — UUID of the adhoc job

**SQL:**
```sql
SELECT id, client_id, status, progress FROM adhoc_jobs WHERE id = $1
```

**Response:**
```ts
interface Job {
  id: string;
  client_id: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  progress: number;  // 0–100
}
```

**Error:** `404 { error: "Job not found" }`

---

## Client-side API Wrappers (`client/src/api/clients.ts`)

Types are imported directly from the generated file. Pages import through the `../types` shim.

```ts
import axios from "axios";
import type { ClientSearchResult, ClientDetail, Job } from "./gen/types.gen";

const api = axios.create({ baseURL: "http://localhost:3001" });

export async function searchClients(q: string, priority: string, type: string): Promise<ClientSearchResult[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (priority) params.set("priority", priority);
  if (type) params.set("type", type);
  const res = await api.get<ClientSearchResult[]>(`/api/clients/search?${params}`);
  return res.data;
}

export async function getClientDetail(id: string): Promise<ClientDetail> {
  const res = await api.get<ClientDetail>(`/api/clients/${id}/details`);
  return res.data;
}

export async function getJob(id: string): Promise<Job> {
  const res = await api.get<Job>(`/api/jobs/${id}`);
  return res.data;
}
```

---

## Package Scripts

```json
"scripts": {
  "dev":     "tsx watch index.ts",
  "migrate": "tsx migrate.ts",
  "seed":    "tsx seed.ts",
  "setup":   "tsx migrate.ts && tsx seed.ts"
}
```

---

## Server Dependencies

```json
"dependencies": {
  "cors": "^2.8.6",
  "dotenv": "^17.x",
  "express": "^5.2.1",
  "pg": "^8.x",
  "tsx": "^4.x",
  "uuid": "^13.x"
}
```

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| ID | Enhancement | Notes |
|---|---|---|
| API-01 | Environment variables | Move DB creds + PORT to `.env` using `dotenv` (already installed) |
| API-02 | `POST /api/jobs` | Create a new adhoc job (trigger LLM scrape for a client) |
| API-03 | `PATCH /api/jobs/:id` | Update job status/progress — called by the LLM worker |
| API-04 | `PATCH /api/clients/:id` | Update operational data fields editable by reps |
| API-05 | Error handling middleware | Global Express error handler with structured `{ error, code }` response |
| API-06 | Request validation | Zod validation middleware on all inputs |
| API-07 | Rate limiting | `express-rate-limit` on search endpoint |
| API-08 | Auth middleware | JWT or session check — currently no auth at all |
| API-09 | Logging | `morgan` request logging for dev, structured JSON logging for prod |
| API-10 | Health check endpoint | `GET /health` → `{ status: "ok", db: "connected" }` |
| API-11 | `POST /api/clients/:id/notes` | Save visit notes to a `notes` table |
| API-12 | CORS for production | Replace hardcoded `http://localhost:5173` with env var |
| API-13 | `required` on response schema fields | Add `required:` to all OpenAPI response schemas — done ✅ |
| API-14 | Full hey-api SDK client | Switch from axios + hand-written wrappers to hey-api's `@hey-api/client-axios` SDK for auto-generated request functions |
| API-15 | Generate script in CI | Run `npm run generate` in CI and fail if `types.gen.ts` is stale (drift detection) |
