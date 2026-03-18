# Moco Analytics — Feature Specs

Each file below is a self-contained spec for one feature. Open any file in a new Claude Code session to continue work on that feature.

---

## Feature Index

| File | Feature | Status |
|---|---|---|
| [FEAT-01-dashboard.md](./FEAT-01-dashboard.md) | Territory Dashboard — KPI cards, lead pipeline, charts | Complete (v1) |
| [FEAT-02-client-list.md](./FEAT-02-client-list.md) | Client List — Up Next strip, search/filters, TanStack Table | Complete (v1) |
| [FEAT-03-client-detail.md](./FEAT-03-client-detail.md) | Client Detail — 3-tab drilldown, warehouse latency, pitch actions | Complete (v1) |
| [FEAT-04-navigation-layout.md](./FEAT-04-navigation-layout.md) | Navigation & Layout — Moco sidebar, brand colours, routing | Complete (v1) |
| [FEAT-05-database-seeding.md](./FEAT-05-database-seeding.md) | Database & Seeding — Postgres schema, migrate, seed scripts | Complete (v1) |
| [FEAT-06-api-backend.md](./FEAT-06-api-backend.md) | API & Backend — Express 5, 3 endpoints, dual-path architecture | Complete (v1) |
| [FEAT-07-job-polling.md](./FEAT-07-job-polling.md) | Job Polling — LLM scraper, adhoc_jobs, TanStack Query polling | Scaffolded (worker missing) |
| [FEAT-08-csv-export.md](./FEAT-08-csv-export.md) | Async CSV Export — job-based export, progress polling, file download | Complete (v1) |
| [FEAT-09-real-client-data-seeding.md](./FEAT-09-real-client-data-seeding.md) | Real Client Data Seeding — replace mock venues with real CSV/spreadsheet data | Scaffolded |
| [FEAT-10-railway-deployment.md](./FEAT-10-railway-deployment.md) | Railway Deployment — persistent shareable demo URL, single-port Express + Postgres | Not started |
| [FEAT-11-persona-dashboard.md](./FEAT-11-persona-dashboard.md) | Persona-Aware Dashboard — 3 sidebar personas (SE/BDM/SM), config-driven, personaStore for drilldowns | Complete (v1) |
| [FEAT-13-sales-manager-dashboard.md](./FEAT-13-sales-manager-dashboard.md) | Sales Manager Dashboard — team pipeline, quota attainment, territory rollup (SM persona) | Scaffolded |
| [FEAT-14-bdm-dashboard.md](./FEAT-14-bdm-dashboard.md) | BDM General Dashboard — dedicated page (Rodney, Queensland), top-10 sold clients + new-clients basket analysis with filters & editable interaction | Complete (v2) |

---

## How to Start the App

```bash
# 1. Start DB
docker-compose up -d

# 2. (First run only) Migrate + seed
cd server && npm run setup

# 3. Start API server (port 3001)
cd server && npm run dev

# 4. Start frontend (port 5173)
cd client && npm run dev

# Open http://localhost:5173
```

---

## Architecture Summary

```
┌─────────────────────────────┐    ┌──────────────────────────┐
│  React 19 + Vite (port 5173)│    │  Express 5 (port 3001)   │
│                             │    │                          │
│  TanStack Router            │◄──►│  /api/clients/search           │  Fast <50ms
│  TanStack Query             │    │  /api/clients/:id/details      │  Slow 1.5s
│  TanStack Table             │    │  /api/jobs/:id                 │  Poll
│  Recharts                   │    │  /api/clients/export/jobs      │  Async export
│                             │    │  /api/clients/export/files/:f  │  Download
│                             │    │                                │
│  shadcn/ui + Tailwind v4    │    │  pg.Pool → Postgres 16         │
└─────────────────────────────┘    └────────────────────────────────┘
                                              │
                                   ┌──────────┴──────────┐
                                   │  Docker: moco_db_poc │
                                   │                      │
                                   │  clients_search      │  Fast path
                                   │  warehouse_details   │  Slow path
                                   │  adhoc_jobs          │  Job queue
                                   └─────────────────────-┘
```

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| Dual-path (fast + slow table) | Allows <50ms list/search while simulating real warehouse latency on detail |
| `upside_value` computed from `sku_gaps` at seed time | Numbers are consistent — list upside matches detail breakdown |
| `top_gaps`, `gap_count` denormalised into fast table | "Pitch These" badges in list view without a warehouse call |
| `priority` is static (seed-time field) | Set by the sales manager based on territory knowledge, not derived |
| TanStack Router `validateSearch` with zod | Type-safe URL filter params enable Dashboard → List deep-links |
| 1.5s `setTimeout` in detail endpoint | Represents real warehouse behaviour — deliberately preserved |
| Moco brand colour `#0058A4` inline style | Sidebar uses inline style; CSS custom property `--primary` set in oklch for shadcn |
| Async job-based CSV export (FEAT-08) | Reuses `adhoc_jobs` + TanStack Query polling pattern; `result_url` on job row points to `/tmp/exports/<jobId>.csv` served by Express |
| SRP API layer — `api/http.ts`, `api/clients.ts`, `api/jobs.ts`, `api/export.ts` | One file per resource; axios instance extracted to `http.ts` so it is never duplicated |
| Custom query hooks — `hooks/useClients`, `useClientDetail`, `useExportJob` | Query key, `queryFn`, and options (staleTime, refetchInterval, refetchOnWindowFocus) live in one place; pages call the hook, not raw `useQuery` |
| Zustand stores for global state — `stores/exportStore`, `stores/filterStore` | Export job ID survives navigation; filter state shared across Dashboard deep-links without prop drilling |
