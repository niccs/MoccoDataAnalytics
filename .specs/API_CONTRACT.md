# API Contract

> **Canonical spec:** The live OpenAPI 3.0.3 spec is served by the running server at `GET /api/docs.json`.
> Interactive Swagger UI: `GET /api/docs`.
> TypeScript types are auto-generated from this spec — run `cd client && npm run generate` to update.

---

## 1. Search API (Fast Path)

- **Endpoint:** `GET /api/clients/search`
- **Query Params:** `q` (string), `priority` (string), `type` (string)
- **Target Latency:** <50ms
- **Response:** Array of `clients_search` objects.

**Response fields per item:**
```ts
{
  id: string;
  name: string;
  business_type: string;
  priority: "P1" | "P2" | "P3";
  moco_wallet_share: number;
  upside_value: number;
  top_gaps: string | null;
  gap_count: number | null;
  ingredient_count: number | null;
  lat: number | null;
  lng: number | null;
}
```

## 2. Detail API (Slow Path)

- **Endpoint:** `GET /api/clients/:id/details`
- **Simulation:** Hard-coded `setTimeout(1500)` in Node.js.
- **Response:** Full 41-point data object (Joins `clients_search` + `warehouse_details`).

## 3. Job Status API

- **Endpoint:** `GET /api/jobs/:id`
- **Purpose:** Polled by `useExportJob` hook every 2 seconds until COMPLETED or FAILED.
- **Response:** `{ id, client_id, status, progress, result_url }`

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Job identifier |
| `client_id` | UUID \| null | Null for export jobs |
| `status` | `PENDING \| RUNNING \| COMPLETED \| FAILED` | |
| `progress` | integer 0–100 | |
| `result_url` | string \| null | Set when COMPLETED — e.g. `/api/clients/export/files/<jobId>.csv` |

## 4. Async CSV Export

- **Endpoint:** `POST /api/clients/export/jobs`
- **Body:** `{ q: string, priority: string, type: string }` — same filters as search
- **Response:** `{ jobId: string }`
- **Behaviour:** Creates a row in `adhoc_jobs`, fires a background worker via `setImmediate`, returns `202` immediately. Client polls `GET /api/jobs/:jobId` for progress.

## 5. Export File Download

- **Endpoint:** `GET /api/clients/export/files/:filename`
- **Filename format:** `<jobId>.csv` — UUID-based, sanitised by regex before serving
- **Response:** `text/csv` with `Content-Disposition: attachment; filename="clients.csv"`
- **Triggered by:** `useEffect` in `RootLayout` sets `window.location.href` to `result_url` when job is COMPLETED
