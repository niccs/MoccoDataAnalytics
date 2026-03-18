import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";
import clientsRouter from "./routes/clients.ts";
import jobsRouter from "./routes/jobs.ts";

const app = express();
const PORT = 3001;

// ── OpenAPI spec ──────────────────────────────────────────────────────────────

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Moco Analytics API",
      version: "1.0.0",
      description: `
**Thin Backend** for the Moco Food Analytics POC.

Two-path data model:
- **Fast Path** — \`/api/clients/search\` hits \`clients_search\` table. Target latency <50ms.
- **Slow Path** — \`/api/clients/:id/details\` joins \`clients_search + warehouse_details\` with a deliberate 1.5s delay simulating a real warehouse pull.
- **Jobs** — \`/api/jobs/:id\` is polled by the frontend every 2s to track async LLM scraper progress.
      `,
    },
    servers: [{ url: "http://localhost:3001", description: "Local dev" }],
  },
  apis: ["./routes/*.ts"],
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/api/docs.json", (_req, res) => res.json(swaggerSpec));

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────

app.use("/api/clients", clientsRouter);
app.use("/api/jobs", jobsRouter);

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Moco API running on http://localhost:${PORT}`);
  console.log(`API docs:      http://localhost:${PORT}/api/docs`);
  console.log(`OpenAPI JSON:  http://localhost:${PORT}/api/docs.json`);
});
