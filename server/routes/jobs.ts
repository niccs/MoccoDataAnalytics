import { Router } from "express";
import { pool } from "../db.ts";

const router = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Job:
 *       type: object
 *       required: [id, client_id, status, progress]
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           example: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
 *         client_id:
 *           type: string
 *           format: uuid
 *           example: "3fa85f64-5717-4562-b3fc-2c963f66afa6"
 *         status:
 *           type: string
 *           enum: [PENDING, RUNNING, COMPLETED, FAILED]
 *           example: "RUNNING"
 *         progress:
 *           type: integer
 *           minimum: 0
 *           maximum: 100
 *           example: 42
 *         result_url:
 *           type: string
 *           nullable: true
 *           description: Download URL — set when status is COMPLETED
 *           example: "/api/clients/export/files/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.csv"
 */

/**
 * @openapi
 * /api/jobs/{id}:
 *   get:
 *     tags:
 *       - Jobs
 *     summary: Poll ad-hoc job status
 *     description: >
 *       Returns the current state of an async LLM scraper job.
 *       The frontend polls this endpoint every 2 seconds via TanStack Query
 *       (`refetchInterval: 2000`) until `status` reaches `COMPLETED` or `FAILED`,
 *       at which point polling stops automatically.
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         description: Job UUID (returned when the job was created)
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Current job state
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Job'
 *             examples:
 *               running:
 *                 summary: Job in progress
 *                 value:
 *                   id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
 *                   client_id: "3fa85f64-5717-4562-b3fc-2c963f66afa6"
 *                   status: "RUNNING"
 *                   progress: 42
 *               completed:
 *                 summary: Job finished
 *                 value:
 *                   id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
 *                   client_id: "3fa85f64-5717-4562-b3fc-2c963f66afa6"
 *                   status: "COMPLETED"
 *                   progress: 100
 *       404:
 *         description: Job not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Job not found"
 */
router.get("/:id", async (req, res) => {
  const { id } = req.params;

  const result = await pool.query(
    `SELECT id, client_id, status, progress, result_url FROM adhoc_jobs WHERE id = $1`,
    [id],
  );

  if (result.rows.length === 0) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(result.rows[0]);
});

export default router;
