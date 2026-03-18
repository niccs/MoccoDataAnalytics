# FEAT-08 — Async CSV Export (Job-Based)

## Overview

The current "Download CSV" button on the Client List page is client-side only — it converts whatever rows TanStack Query has already fetched into a CSV Blob in the browser. This works for 50 seed rows but has two fundamental problems at warehouse scale:

1. **The search endpoint only returns what fits in one JSON response.** A full warehouse export with 10,000+ rows, warehouse joins, and ingredient data can't be serialised to JSON and sent synchronously without timeouts.
2. **Warehouse queries are slow by nature.** The real Moco warehouse pull already has a simulated 1.5s delay per client detail — a full export could take 30–60 seconds. You cannot hold an HTTP connection open that long.

The correct pattern — already established in this codebase for LLM scraper jobs — is **async job-based export**:

1. User clicks Download → `POST /api/clients/export/jobs` → returns `{ jobId }`
2. Frontend polls `GET /api/jobs/:jobId` every 2s (same TanStack Query `refetchInterval` pattern as FEAT-07)
3. A server worker runs the warehouse query in the background, generates the CSV, stores the file
4. When `status = COMPLETED`, the job row contains a `result_url` pointing to the generated file
5. Frontend navigates to the download URL → browser saves the file

This reuses the `adhoc_jobs` table, the existing polling endpoint, and the existing job polling UI pattern — no new infrastructure needed.

---

## Status: Planned

---

## Key Files

| File | Change when implemented |
|---|---|
| `server/migrate.ts` | Add `result_url TEXT` column to `adhoc_jobs` (stores download path/URL once complete) |
| `server/routes/clients.ts` | Add `POST /api/clients/export/jobs` — creates export job, kicks off background worker |
| `server/routes/jobs.ts` | `GET /api/jobs/:id` already exists — no change needed for polling |
| `client/src/pages/ClientListPage.tsx` | Replace `downloadCsv()` call with job creation + polling logic |
| `client/src/api/clients.ts` | Add `createExportJob(q, priority, type)` wrapper |
| `server/migrate.ts` | Add `result_url` column to `adhoc_jobs` |

---

## Database Change

`adhoc_jobs` needs one new column to carry the download location once the job completes:

```sql
ALTER TABLE adhoc_jobs ADD COLUMN IF NOT EXISTS result_url TEXT;
```

The `result_url` is `NULL` while the job is PENDING/RUNNING, then set to the download path when COMPLETED.

---

## API Changes

### `POST /api/clients/export/jobs` — Create export job

**Request body:**
```json
{
  "q": "salmon",
  "priority": "P1",
  "type": "Restaurant"
}
```

**Response `202 Accepted`:**
```json
{
  "jobId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}
```

**Behaviour:**
- Inserts a row into `adhoc_jobs` with `status = PENDING`
- Kicks off the export worker asynchronously (Node `setImmediate` or a worker thread)
- Returns immediately with the `jobId`

---

### `GET /api/jobs/:id` — Poll (already exists, no change)

The existing endpoint returns `{ id, client_id, status, progress, result_url }` once `result_url` column is added.

When `status = COMPLETED`, `result_url` will be set (e.g. `/api/clients/export/files/abc123.csv`).

---

### `GET /api/clients/export/files/:filename` — Download the generated file

Serves the pre-generated CSV file from temporary storage.

**Response headers:**
```
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="clients.csv"
```

---

## Export Worker (runs in background after job creation)

```
1. Update job: status = RUNNING, progress = 0
2. Run SQL query against clients_search (same filters as /search)
3. Build CSV string row by row, updating progress as rows are processed
4. Write CSV to temp storage (e.g. /tmp/exports/<jobId>.csv or in-memory for POC)
5. Update job: status = COMPLETED, progress = 100,
              result_url = `/api/clients/export/files/<jobId>.csv`
```

For POC: write to `/tmp/exports/` on the Node server filesystem.
For production: write to S3/object storage, set `result_url` to a pre-signed URL.

---

## CSV Columns

Same as the original spec:
```
Name, Type, Priority, Wallet Share %, Upside Value, Top Gaps
```

---

## Client-Side Flow

```tsx
// 1. User clicks Download → create job
const { jobId } = await createExportJob(q, priority, type);

// 2. Start polling (reuse TanStack Query pattern from FEAT-07)
const { data: job } = useQuery({
  queryKey: ["export-job", jobId],
  queryFn: () => getJob(jobId),
  refetchInterval: (query) =>
    query.state.data?.status === "COMPLETED" ||
    query.state.data?.status === "FAILED" ? false : 2000,
  enabled: !!jobId,
});

// 3. When COMPLETED → trigger download
useEffect(() => {
  if (job?.status === "COMPLETED" && job.result_url) {
    window.location.href = `http://localhost:3001${job.result_url}`;
  }
}, [job]);
```

Show a progress indicator (shadcn `Progress`) while polling, same as the LLM scraper job UI in FEAT-07.

---

## `adhoc_jobs` Updated OpenAPI Schema

The `Job` schema in `server/routes/jobs.ts` will need `result_url` added:

```yaml
Job:
  type: object
  required: [id, client_id, status, progress]
  properties:
    id:
      type: string
      format: uuid
    client_id:
      type: string
      format: uuid
    status:
      type: string
      enum: [PENDING, RUNNING, COMPLETED, FAILED]
    progress:
      type: integer
    result_url:
      type: string
      nullable: true
      description: Download URL — set when status is COMPLETED
```

After updating the JSDoc, run `cd client && npm run generate` to update `types.gen.ts`.

---

## Comparison: Sync vs Async Export

| | Synchronous `GET /api/clients/export` | Async job (this spec) |
|---|---|---|
| Max dataset size | ~1,000 rows before timeout | Unlimited |
| UX while waiting | Browser spinner, no feedback | Progress bar, can do other things |
| Works for warehouse join | No (too slow) | Yes |
| Complexity | Low | Medium |
| Reuses existing patterns | No | Yes — adhoc_jobs + polling |

The synchronous approach is fine as a **future quick path for small filtered exports** (e.g. "export only P1 clients in my suburb" → 20 rows). The async job approach is needed for full warehouse exports.

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| CSV-01 | S3 / object storage for export files | Replace `/tmp/` with S3; `result_url` becomes a pre-signed URL with 1-hour expiry |
| CSV-02 | pg-cursor streaming to file | Write rows to the temp file incrementally while reading from Postgres — avoids holding all rows in Node memory |
| CSV-03 | Export progress based on row count | `SELECT COUNT(*)` before export → use as denominator for accurate progress % |
| CSV-04 | Cleanup of old export files | Cron job / `setTimeout` to delete `/tmp/exports/*.csv` files older than 1 hour |
| CSV-05 | Synchronous fast-path for small exports | If filter produces <500 rows, skip the job queue and stream directly — same UX, lower overhead |
| CSV-06 | Warehouse detail export | Export full 41-point `warehouse_details` per client — requires the job queue (slow path data) |
