# FEAT-10 — Railway Deployment

## Overview
Deploys the Moco Analytics POC to a persistent, shareable URL on Railway for client demos. The Express backend serves both the API and the built Vite frontend as static files from a single port, backed by a Railway-managed Postgres 16 instance. This removes the requirement for the developer's machine to be running during demos and gives stakeholders a stable link they can revisit at any time.

---

## Status: Not started

---

## Key Files

| File | Role |
|---|---|
| `server/index.ts` | Add static file serving + update DB connection to use `DATABASE_URL` env var |
| `server/seed.ts` | Run against Railway DB after deploy using `DATABASE_URL` connection string |
| `server/package.json` | Add `build` and `start` scripts for Railway |
| `client/src/api/http.ts` | Update `baseURL` to use `VITE_API_URL` env var with local fallback |
| `docker-compose.yml` | Unchanged — local dev only, not used in Railway |

---

## Data Source
- Same API endpoints as local — no new endpoints
- Railway auto-injects `DATABASE_URL` env var pointing to its managed Postgres instance
- Local dev continues to use Docker Postgres on `localhost:5432` (no change)

---

## Layout / UI
No UI changes. This is an infrastructure/deployment change only. The app looks and behaves identically — same pages, same latency simulation, same features.

---

## Implementation Notes

### Single-port strategy
Build the Vite frontend and serve it from Express so everything runs on one Railway service (one URL, one deployment):

```ts
// server/index.ts — add after all API routes
import path from "path";
app.use(express.static(path.join(__dirname, "../../client/dist")));
app.get("*", (_, res) =>
  res.sendFile(path.join(__dirname, "../../client/dist/index.html"))
);
```

### DB connection — local + Railway compatible
```ts
// server/index.ts (or server/db.ts if pool is extracted)
const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      }
    : {
        user: "moco_user",
        host: "localhost",
        database: "moco_analytics",
        password: "moco_password",
        port: 5432,
      }
);
```
- `DATABASE_URL` set → Railway production mode
- `DATABASE_URL` not set → local Docker fallback (existing behaviour preserved)

### Frontend API base URL
```ts
// client/src/api/http.ts
baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3001",
```
Since the frontend is served from the same Express server on Railway, `VITE_API_URL` can be left unset — all `/api/*` calls are relative and work automatically.

### Railway build + start scripts
```json
// server/package.json
"scripts": {
  "build": "cd ../client && npm install && npm run build",
  "start": "node dist/index.js"
}
```
Railway detects `build` and `start` automatically.

### Seeding the Railway database
Railway provides a connection string in the Postgres service dashboard. Run locally:
```bash
DATABASE_URL=<railway-postgres-connection-string> cd server && npm run seed
```

### Re-seeding after real data arrives (FEAT-09)
Update `server/seed.ts` with real client data locally → run seed against Railway DB → demo reflects real records.

---

## Railway Setup Steps (UI)

1. Go to [railway.app](https://railway.app) → **New Project**
2. Add **Postgres** service → `DATABASE_URL` env var is auto-injected into all services
3. Add **GitHub repo** service → connect the repo
4. Set environment variables on the Node service:
   - `NODE_ENV=production`
   - `PORT` is set automatically by Railway
5. Railway deploys on every `git push` to `main`
6. **Settings → Generate Domain** → shareable URL

---

## Prerequisites

| Requirement | Status |
|---|---|
| Codebase pushed to GitHub | Not done — repo is local only |
| Railway account | Needed |
| Real seed data (FEAT-09) | Recommended before first demo deploy |

---

## Type Definitions
No new types. No API schema changes.

---

## Dependencies
No new packages required. All changes use Node.js built-ins (`path`) and existing `pg` pool.

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| 10-01 | `.env` file for local credentials | Move hardcoded DB creds to `.env` + `dotenv` (already installed per FEAT-05 DB-09) |
| 10-02 | GitHub Actions CI | Auto-run `npm run build` on PR to catch build failures before deploy |
| 10-03 | Railway staging environment | Separate staging vs production Railway project for testing seed changes before they go live |
| 10-04 | Custom domain | Replace `*.railway.app` with a branded domain for client-facing demos |
| 10-05 | Health check endpoint | `GET /api/health` returning `{ status: "ok" }` for Railway uptime monitoring |
