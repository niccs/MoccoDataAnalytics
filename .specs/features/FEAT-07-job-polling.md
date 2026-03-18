# FEAT-07 — Job Polling (LLM Scraper)

## Overview
The `adhoc_jobs` table tracks async LLM scraping jobs that enrich competitor intel data for a client. The frontend polls `GET /api/jobs/:id` every 2 seconds until the job reaches `COMPLETED` or `FAILED`. The intent is a "Refresh Intel" button on the Client Detail page that triggers a real-time web scrape of competitor news, which then updates `warehouse_details.competitor_intel`. The backend job worker is **not yet implemented** — only the polling infrastructure and data model exist.

---

## Status: Scaffolded — Polling infrastructure ready, job creation + worker missing

---

## Key Files

| File | Role | Status |
|---|---|---|
| `server/routes/jobs.ts` | `GET /api/jobs/:id` poll endpoint | Done |
| `server/migrate.ts` | `adhoc_jobs` table creation | Done |
| `client/src/api/clients.ts` | `getJob(id)` axios wrapper | Done |
| `client/src/types.ts` | `Job` interface | Done |
| `client/src/pages/ClientDetailPage.tsx` | Intel tab (placeholder, no job trigger) | Partial |

---

## Data Model

```sql
CREATE TABLE IF NOT EXISTS adhoc_jobs (
  id        UUID PRIMARY KEY,
  client_id UUID REFERENCES clients_search(id) ON DELETE CASCADE,
  status    VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING | RUNNING | COMPLETED | FAILED
  progress  INTEGER DEFAULT 0                          -- 0–100
);
```

```ts
interface Job {
  id: string;
  client_id: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  progress: number;
}
```

---

## Existing API

### `GET /api/jobs/:id`

Returns current job state. Used by frontend polling.

```ts
// server/routes/jobs.ts
router.get("/:id", async (req, res) => {
  const result = await pool.query(
    "SELECT id, client_id, status, progress FROM adhoc_jobs WHERE id = $1",
    [req.params.id],
  );
  if (result.rows.length === 0) {
    res.status(404).json({ error: "Job not found" });
    return;
  }
  res.json(result.rows[0]);
});
```

---

## What Needs to Be Built

### 1. `POST /api/jobs` — Create a Job

Add to `server/routes/jobs.ts`:
```ts
router.post("/", async (req, res) => {
  const { client_id } = req.body;
  const id = uuidv4();
  await pool.query(
    "INSERT INTO adhoc_jobs (id, client_id, status, progress) VALUES ($1, $2, 'PENDING', 0)",
    [id, client_id],
  );
  // Kick off async worker (fire and forget)
  runScraperJob(id, client_id);
  res.json({ id });
});
```

### 2. Job Worker (`server/workers/scraper.ts`)

```ts
export async function runScraperJob(jobId: string, clientId: string) {
  await updateJob(jobId, "RUNNING", 10);

  // 1. Fetch client name from DB
  // 2. Scrape competitor news / Google Maps / etc.
  // 3. Update warehouse_details.competitor_intel
  // 4. Update job to COMPLETED

  await updateJob(jobId, "COMPLETED", 100);
}

async function updateJob(id: string, status: string, progress: number) {
  await pool.query(
    "UPDATE adhoc_jobs SET status = $1, progress = $2 WHERE id = $3",
    [status, progress, id],
  );
}
```

### 3. Frontend — "Refresh Intel" Button + Polling

In `ClientDetailPage.tsx`, Intel tab:

```tsx
// State
const [jobId, setJobId] = useState<string | null>(null);

// Polling — only active when jobId exists and job is not terminal
const { data: job } = useQuery({
  queryKey: ["job", jobId],
  queryFn: () => getJob(jobId!),
  enabled: !!jobId,
  refetchInterval: (query) => {
    const status = query.state.data?.status;
    return status === "COMPLETED" || status === "FAILED" ? false : 2000;
  },
});

// Trigger
async function handleRefreshIntel() {
  const res = await axios.post("http://localhost:3001/api/jobs", { client_id: client.id });
  setJobId(res.data.id);
}

// UI
<Button onClick={handleRefreshIntel} disabled={job?.status === "RUNNING"}>
  {job?.status === "RUNNING" ? `Scraping... ${job.progress}%` : "Refresh Intel"}
</Button>

{job?.status === "RUNNING" && (
  <Progress value={job.progress} className="h-2 mt-2" />
)}

{job?.status === "COMPLETED" && (
  <p className="text-xs text-emerald-600 mt-1">Intel updated successfully</p>
)}

{job?.status === "FAILED" && (
  <p className="text-xs text-red-600 mt-1">Scrape failed — try again</p>
)}
```

### 4. Invalidate Cache on Completion

When job reaches `COMPLETED`, invalidate the detail query so fresh intel is shown:
```ts
const queryClient = useQueryClient();

useEffect(() => {
  if (job?.status === "COMPLETED") {
    queryClient.invalidateQueries({ queryKey: ["client-detail", clientId] });
  }
}, [job?.status]);
```

---

## TanStack Query Polling Pattern

```ts
refetchInterval: (query) => {
  const status = query.state.data?.status;
  // Poll every 2s while running, stop when terminal
  return (status === "COMPLETED" || status === "FAILED") ? false : 2000;
}
```

This is the correct TanStack Query v5 pattern — pass a function to `refetchInterval` that returns `false` to stop polling.

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| J-01 | Real web scraper | Use Puppeteer or Playwright to scrape Google Maps / news for competitor intel |
| J-02 | LLM summarisation | After scraping raw text, call OpenAI/Claude API to summarise into structured `CompetitorIntel` JSON |
| J-03 | Job history | Show past jobs per client with timestamps (add `created_at`, `completed_at` columns) |
| J-04 | Job queue | Use a proper queue (BullMQ + Redis) for prod — prevents concurrent scrapes |
| J-05 | `DELETE /api/jobs/:id` | Cancel a running job |
| J-06 | Error message field | Add `error_message TEXT` column to `adhoc_jobs` for failure details |
| J-07 | Webhook / SSE | Replace polling with Server-Sent Events for real-time push |
| J-08 | Scheduled jobs | Cron to auto-refresh all P1 clients' intel weekly |
