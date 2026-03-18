import { Router } from "express";
import { pool } from "../db.ts";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs/promises";

const router = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     ClientSearchResult:
 *       type: object
 *       required: [id, name, business_type, priority, moco_wallet_share, upside_value]
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           example: "3fa85f64-5717-4562-b3fc-2c963f66afa6"
 *         name:
 *           type: string
 *           example: "Toorak Italian"
 *         business_type:
 *           type: string
 *           example: "Restaurant"
 *         priority:
 *           type: string
 *           enum: [P1, P2, P3]
 *           example: "P1"
 *         moco_wallet_share:
 *           type: integer
 *           minimum: 0
 *           maximum: 100
 *           example: 8
 *         upside_value:
 *           type: number
 *           example: 28000
 *         top_gaps:
 *           type: string
 *           nullable: true
 *           example: "Black Truffle, Burrata"
 *         gap_count:
 *           type: integer
 *           nullable: true
 *           example: 2
 *         ingredient_count:
 *           type: integer
 *           nullable: true
 *           example: 3
 *         lat:
 *           type: number
 *           nullable: true
 *           example: -37.8406
 *         lng:
 *           type: number
 *           nullable: true
 *           example: 145.0124
 *
 *     IngredientRow:
 *       type: object
 *       required: [name, mocoStatus, usageKgPerWeek, weeklyValue]
 *       properties:
 *         name:
 *           type: string
 *         mocoStatus:
 *           type: string
 *           enum: ["Sells Now", "Can Sell", "Can't Sell"]
 *         usageKgPerWeek:
 *           type: number
 *         weeklyValue:
 *           type: number
 *
 *     SkuGap:
 *       type: object
 *       required: [sku, potentialMocoSku, potentialWeeklyValue]
 *       properties:
 *         sku:
 *           type: string
 *         potentialMocoSku:
 *           type: string
 *         potentialWeeklyValue:
 *           type: number
 *
 *     PurchaseTrends:
 *       type: object
 *       required: [months, spend, categories]
 *       properties:
 *         months:
 *           type: array
 *           items:
 *             type: string
 *         spend:
 *           type: array
 *           items:
 *             type: number
 *         categories:
 *           type: object
 *           additionalProperties:
 *             type: number
 *
 *     MenuItem:
 *       type: object
 *       required: [name, price, description, category]
 *       properties:
 *         name:
 *           type: string
 *           example: "Sirloin"
 *         price:
 *           type: string
 *           example: "$42"
 *         description:
 *           type: string
 *           example: "300g – grass fed beef sirloin"
 *         category:
 *           type: string
 *           example: "Mains"
 *
 *     OperationalData:
 *       type: object
 *       required: [peak, trends, seatingCapacity, openDays]
 *       properties:
 *         peak:
 *           type: string
 *         trends:
 *           type: string
 *         seatingCapacity:
 *           type: integer
 *         openDays:
 *           type: string
 *         contactName:
 *           type: string
 *           nullable: true
 *           example: "Sarah Mitchell"
 *         contactPhone:
 *           type: string
 *           nullable: true
 *           example: "0412 345 678"
 *
 *     CompetitorIntel:
 *       type: object
 *       required: [nearbyCompetitors, recentNews, lastScraped]
 *       properties:
 *         nearbyCompetitors:
 *           type: array
 *           items:
 *             type: string
 *         recentNews:
 *           type: string
 *         lastScraped:
 *           type: string
 *           format: date
 *
 *     ClientDetail:
 *       type: object
 *       required: [id, name, business_type, priority, moco_wallet_share, upside_value, menu_ingredients, sku_gaps, purchase_trends, operational_data, competitor_intel, menu_items]
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *         business_type:
 *           type: string
 *         priority:
 *           type: string
 *           enum: [P1, P2, P3]
 *         moco_wallet_share:
 *           type: integer
 *         upside_value:
 *           type: number
 *         menu_ingredients:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/IngredientRow'
 *         sku_gaps:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SkuGap'
 *         purchase_trends:
 *           $ref: '#/components/schemas/PurchaseTrends'
 *         operational_data:
 *           $ref: '#/components/schemas/OperationalData'
 *         competitor_intel:
 *           $ref: '#/components/schemas/CompetitorIntel'
 *         menu_items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MenuItem'
 */

/**
 * @openapi
 * /api/clients/search:
 *   get:
 *     tags:
 *       - Clients
 *     summary: Search clients (fast path)
 *     description: >
 *       Returns the full client list from the `clients_search` fast-path table.
 *       All three query params are optional — omit them to return all clients.
 *       Searches both `name` and `ingredients_flat` (denormalised ingredient list).
 *       Target latency <50ms.
 *     parameters:
 *       - name: q
 *         in: query
 *         description: Free-text search against client name or ingredient list (case-insensitive)
 *         schema:
 *           type: string
 *         example: salmon
 *       - name: priority
 *         in: query
 *         description: Filter by priority tier
 *         schema:
 *           type: string
 *           enum: [P1, P2, P3]
 *       - name: type
 *         in: query
 *         description: Filter by business type
 *         schema:
 *           type: string
 *           enum: [Restaurant, Pub, Café, Club, Takeaway, Bar]
 *     responses:
 *       200:
 *         description: Array of matching clients, ordered by upside_value DESC
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/ClientSearchResult'
 */
router.get("/search", async (req, res) => {
  const q = typeof req.query["q"] === "string" ? req.query["q"].trim() : "";
  const priority = typeof req.query["priority"] === "string" ? req.query["priority"].trim() : "";
  const type = typeof req.query["type"] === "string" ? req.query["type"].trim() : "";

  const search = q ? `%${q}%` : null;

  const result = await pool.query(
    `SELECT id, name, business_type, priority, moco_wallet_share, upside_value,
            top_gaps, gap_count, lat, lng,
            array_length(string_to_array(ingredients_flat, ','), 1) AS ingredient_count
     FROM clients_search
     WHERE ($1::text IS NULL OR name ILIKE $1 OR ingredients_flat ILIKE $1)
       AND ($2 = '' OR priority = $2)
       AND ($3 = '' OR business_type = $3)
     ORDER BY upside_value DESC`,
    [search, priority, type],
  );

  res.json(result.rows);
});

/**
 * @openapi
 * /api/clients/{id}/details:
 *   get:
 *     tags:
 *       - Clients
 *     summary: Get full client drilldown (slow path)
 *     description: >
 *       Returns the complete 41-point client profile by joining `clients_search`
 *       and `warehouse_details`. Includes a **hard-coded 1.5s delay** to simulate
 *       the real warehouse data latency. Use shadcn/ui Skeletons on the frontend
 *       to handle this wait gracefully.
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         description: Client UUID
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Full client detail object
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ClientDetail'
 *       404:
 *         description: Client not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Client not found"
 */
router.get("/:id/details", async (req, res) => {
  await new Promise<void>((resolve) => setTimeout(resolve, 1500));

  const { id } = req.params;

  const result = await pool.query(
    `SELECT cs.id, cs.name, cs.business_type, cs.priority, cs.moco_wallet_share, cs.upside_value,
            wd.menu_ingredients, wd.sku_gaps, wd.purchase_trends, wd.operational_data, wd.competitor_intel,
            COALESCE(wd.menu_items, '[]'::jsonb) AS menu_items
     FROM clients_search cs
     JOIN warehouse_details wd ON wd.client_id = cs.id
     WHERE cs.id = $1`,
    [id],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "Client not found" });
    return;
  }

  res.json(result.rows[0]);
});

/**
 * @openapi
 * /api/clients/export/jobs:
 *   post:
 *     tags:
 *       - Clients
 *     summary: Create async CSV export job
 *     description: >
 *       Creates a background job that queries `clients_search` with the supplied
 *       filters, generates a CSV file, and stores it on disk. Returns immediately
 *       with a `jobId` — poll `GET /api/jobs/:jobId` every 2s until
 *       `status = COMPLETED`, then navigate to `result_url` to download.
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               q:
 *                 type: string
 *                 description: Free-text search filter
 *               priority:
 *                 type: string
 *                 enum: [P1, P2, P3]
 *               type:
 *                 type: string
 *                 enum: [Restaurant, Pub, Café, Club, Takeaway, Bar]
 *     responses:
 *       202:
 *         description: Export job accepted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [jobId]
 *               properties:
 *                 jobId:
 *                   type: string
 *                   format: uuid
 *                   example: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
 */
router.post("/export/jobs", async (req, res) => {
  const q = typeof req.body["q"] === "string" ? req.body["q"].trim() : "";
  const priority = typeof req.body["priority"] === "string" ? req.body["priority"].trim() : "";
  const type = typeof req.body["type"] === "string" ? req.body["type"].trim() : "";

  const jobId = uuidv4();

  await pool.query(
    `INSERT INTO adhoc_jobs (id, client_id, status, progress) VALUES ($1, NULL, 'PENDING', 0)`,
    [jobId],
  );

  setImmediate(() => runExportWorker(jobId, q, priority, type));

  res.status(202).json({ jobId });
});

/**
 * @openapi
 * /api/clients/export/files/{filename}:
 *   get:
 *     tags:
 *       - Clients
 *     summary: Download a generated CSV export file
 *     parameters:
 *       - name: filename
 *         in: path
 *         required: true
 *         description: CSV filename returned in `result_url` when the export job completes
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: CSV file download
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *       404:
 *         description: File not found
 */
router.get("/export/files/:filename", async (req, res) => {
  const { filename } = req.params;

  if (!/^[a-f0-9-]+\.csv$/.test(filename)) {
    res.status(400).json({ error: "Invalid filename" });
    return;
  }

  const filePath = path.join("/tmp/exports", filename);

  try {
    await fs.access(filePath);
    const content = await fs.readFile(filePath, "utf-8");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="clients.csv"`);
    res.send(content);
  } catch {
    res.status(404).json({ error: "File not found" });
  }
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function runExportWorker(jobId: string, q: string, priority: string, type: string) {
  try {
    // Simulated warehouse export — progress ticks every ~1s so polling UI is visible
    await pool.query(`UPDATE adhoc_jobs SET status = 'RUNNING', progress = 10 WHERE id = $1`, [
      jobId,
    ]);

    await sleep(1000);
    await pool.query(`UPDATE adhoc_jobs SET progress = 25 WHERE id = $1`, [jobId]);

    const search = q ? `%${q}%` : null;
    const result = await pool.query(
      `SELECT name, business_type, priority, moco_wallet_share, upside_value, top_gaps
       FROM clients_search
       WHERE ($1::text IS NULL OR name ILIKE $1 OR ingredients_flat ILIKE $1)
         AND ($2 = '' OR priority = $2)
         AND ($3 = '' OR business_type = $3)
       ORDER BY upside_value DESC`,
      [search, priority, type],
    );

    await pool.query(`UPDATE adhoc_jobs SET progress = 50 WHERE id = $1`, [jobId]);
    await sleep(1000);
    await pool.query(`UPDATE adhoc_jobs SET progress = 70 WHERE id = $1`, [jobId]);

    const rows = result.rows;
    const headers = ["Name", "Type", "Priority", "Wallet Share %", "Upside Value", "Top Gaps"];
    const csvLines = [
      headers.join(","),
      ...rows.map((r) =>
        [
          `"${String(r.name).replace(/"/g, '""')}"`,
          `"${String(r.business_type ?? "").replace(/"/g, '""')}"`,
          r.priority,
          r.moco_wallet_share,
          r.upside_value,
          `"${String(r.top_gaps ?? "").replace(/"/g, '""')}"`,
        ].join(","),
      ),
    ];

    await sleep(1000);
    await pool.query(`UPDATE adhoc_jobs SET progress = 90 WHERE id = $1`, [jobId]);

    const csv = csvLines.join("\n");
    const exportDir = "/tmp/exports";
    await fs.mkdir(exportDir, { recursive: true });
    await fs.writeFile(path.join(exportDir, `${jobId}.csv`), csv, "utf-8");

    await sleep(500);
    await pool.query(
      `UPDATE adhoc_jobs SET status = 'COMPLETED', progress = 100, result_url = $1 WHERE id = $2`,
      [`/api/clients/export/files/${jobId}.csv`, jobId],
    );
  } catch (err) {
    console.error("Export worker error:", err);
    await pool.query(`UPDATE adhoc_jobs SET status = 'FAILED', progress = 0 WHERE id = $1`, [
      jobId,
    ]);
  }
}

export default router;
