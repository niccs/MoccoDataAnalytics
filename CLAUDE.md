# Moco Food Analytics — Pilot (POC)

## Project Overview

A desktop-only SPA for 6 sales personas in a food distribution context. Demonstrates **Spec-Driven Development (SDD)** and a **Thin Backend** architecture, focusing on identifying sales opportunities through data analytics.

## Tech Stack

| Layer     | Technologies                                                                            |
| --------- | --------------------------------------------------------------------------------------- |
| Frontend  | React 19, Vite, TypeScript, TanStack Table v8, TanStack Router, TanStack Query v5, Tailwind CSS, shadcn/ui, react-leaflet + leaflet |
| Backend   | Node.js, Express 5, TypeScript, tsx, swagger-jsdoc + swagger-ui-express                |
| Database  | Postgres 16 (local Docker)                                                              |
| Dev Tools | docker-compose, @hey-api/openapi-ts (type generation)                                  |

## Architecture

Two-path data model:

- **Fast Path** — Postgres `clients_search` table: real-time search, dashboard metadata, job polling. Target latency <50ms.
- **Slow Path** — Postgres `warehouse_details` table: high-density 41-point client drilldown with a hard-coded 1.5s `setTimeout` to simulate warehouse latency.
- **Jobs** — `adhoc_jobs` table tracks LLM scraper status; frontend polls every 2s via TanStack Query.

## Directory Structure

```
/
├── client/                    # React 19 frontend (Vite, TanStack stack)
│   ├── openapi-ts.config.ts   # hey-api generator config (input: /api/docs.json → src/api/gen/)
│   └── src/
│       ├── pages/             # DashboardPage, ClientListPage, ClientDetailPage, RootLayout
│       ├── api/
│       │   ├── http.ts        # Axios instance (shared, single baseURL config)
│       │   ├── clients.ts     # searchClients, getClientDetail
│       │   ├── jobs.ts        # getJob
│       │   ├── export.ts      # createExportJob
│       │   └── gen/           # AUTO-GENERATED — do not edit by hand
│       │       ├── types.gen.ts  # All TypeScript types from OpenAPI spec
│       │       └── index.ts      # Barrel re-export of types.gen.ts
│       ├── hooks/
│       │   ├── useClients.ts      # useQuery wrapper for searchClients
│       │   ├── useClientDetail.ts # useQuery wrapper for getClientDetail
│       │   ├── useExportJob.ts    # useQuery wrapper for getJob (polling + refetch options)
│       │   └── useDebounce.ts     # Generic debounce hook
│       ├── stores/
│       │   ├── exportStore.ts # Zustand — global exportJobId (survives navigation)
│       │   └── filterStore.ts # Zustand — search/filter state for ClientListPage
│       ├── types.ts           # Re-export shim → ./api/gen/types.gen (pages import from here)
│       └── lib/               # utils.ts (cn, downloadCsv)
├── server/                    # Node.js Express API
│   ├── routes/                # clients.ts, jobs.ts (JSDoc OpenAPI annotations here)
│   ├── index.ts               # Express bootstrap + Swagger UI at /api/docs
│   ├── seed.ts                # DB seeding script (run via: npm run seed)
│   ├── migrate.ts             # DB migration script (run via: npm run migrate)
│   ├── package.json
│   └── tsconfig.json
├── .specs/
│   ├── DB_SCHEMA.md           # Postgres table definitions
│   ├── API_CONTRACT.md        # Endpoint contracts and latency targets
│   └── features/              # Per-feature spec files (FEAT-01 through FEAT-08)
└── docker-compose.yml         # Postgres 16 container (moco_db_poc)
```

## Database (see `.specs/DB_SCHEMA.md`)

| Table               | Purpose                          | Key Fields                                                      |
| ------------------- | -------------------------------- | --------------------------------------------------------------- |
| `clients_search`    | Fast search cache                | id (UUID PK), name, business_type, priority, moco_wallet_share, upside_value, lat, lng |
| `warehouse_details` | Slow warehouse drilldown (1.5s)  | client_id (FK), menu_ingredients, sku_gaps, purchase_trends, operational_data, competitor_intel (all JSONB) |
| `adhoc_jobs`        | LLM scraper job tracking         | id, client_id, status (PENDING/RUNNING/COMPLETED/FAILED), progress (0-100) |

## API Endpoints (see `.specs/API_CONTRACT.md`)

| Method | Path                              | Description                        | Latency  |
| ------ | --------------------------------- | ---------------------------------- | -------- |
| GET    | `/api/clients/search`             | Search clients (`?q=&priority=&type=`) | <50ms |
| GET    | `/api/clients/:id/details`        | Full 41-point drilldown            | ~1.5s    |
| GET    | `/api/jobs/:id`                   | Poll ad-hoc job status             | fast     |
| POST   | `/api/clients/export/jobs`        | Create async CSV export job        | fast     |
| GET    | `/api/clients/export/files/:file` | Download completed CSV file        | fast     |

## Database Connection

```
host:     localhost
port:     5432
database: moco_analytics
user:     moco_user
password: moco_password
```

## Common Commands

```bash
# Start the database
docker-compose up -d

# Run migrations (safe to re-run — uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS)
cd server && npm run migrate

# Seed the database
cd server && npm run seed

# Migrate + seed in one step
cd server && npm run setup

# Start the server (dev)
cd server && npm run dev

# Start the frontend (dev)
cd client && npm run dev

# Regenerate TypeScript types from the live OpenAPI spec (server must be running)
cd client && npm run generate
```

## Development Rules

- Use **TanStack Table** for all tabular data with column grouping.
- Use **shadcn/ui Skeletons** to manage the 1.5s simulated warehouse latency.
- Ensure all deep links are type-safe using **TanStack Router**.
- The simulated 1.5s latency lives in the Express route handler — do not remove it; it represents the real warehouse behaviour.
- Client IDs are UUIDs generated server-side at seed time.
- All `warehouse_details` JSONB columns must be valid JSON arrays/objects (never raw strings).
- Use **react-leaflet `CircleMarker`** (not `Marker`) for map dots — avoids the Vite/Leaflet default icon broken-image issue.
- CSV export uses the async job pattern (FEAT-08): `POST /api/clients/export/jobs` → poll `GET /api/jobs/:id` every 2s → navigate to `result_url` on COMPLETED. See `.specs/features/FEAT-08-csv-export.md`.
- **Never edit `client/src/api/gen/` files by hand** — they are auto-generated. Run `npm run generate` instead.
- **Never edit `client/src/types.ts` directly** — it is a re-export shim pointing to the generated file.
- When adding a new field to any API response, update the JSDoc `@openapi` annotation in the relevant route file, then run `npm run generate` on the client. TypeScript will surface all affected pages immediately.
- OpenAPI schema annotations live in `server/routes/*.ts` JSDoc blocks. The live spec is served at `GET /api/docs.json`; Swagger UI is at `GET /api/docs`.
- Frontend API layer follows SRP — one file per resource: `api/http.ts` (axios), `api/clients.ts`, `api/jobs.ts`, `api/export.ts`. Never put multiple resource types in one file.
- Data fetching hooks live in `hooks/` — one hook per API resource (`useClients`, `useClientDetail`, `useExportJob`). Pages import hooks, not raw `useQuery`.
- Global client-side state (survives navigation) lives in `stores/` as Zustand stores. Component-local state stays as `useState`.
