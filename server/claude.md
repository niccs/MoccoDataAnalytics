# Project: Moco Food Analytics Pilot (POC)

## Project Overview

A desktop-only SPA designed for 6 sales personas in a food distribution context. The app demonstrates "Spec-Driven Development" (SDD) and a "Thin Backend" architecture, focusing on identifying sales opportunities through data analytics.

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript, TanStack Table (v8), TanStack Router, TanStack Query (v5), Tailwind CSS, shadcn/ui.
- **Backend:** Node.js, Express, Postgres (Local Docker).
- **Architecture:** - **Fast Path:** Postgres Cache for real-time search, dashboard metadata, and job polling status.
  - **Slow Path:** Mock Warehouse (Postgres) with a simulated 1.5s latency to mimic heavy data warehouse drilldowns.

## Key Workflows

1. **Real-time Search:** Instant filtering of the client list via the Postgres Cache.
2. **Ad-hoc Polling:** Frontend polls the Postgres `adhoc_jobs` table every 2s to track LLM scraper status.
3. **Drilldown:** Fetches high-density data (41 points) from the "Slow" Warehouse once a client is selected.

## Directory Structure

- `/client`: Frontend React application.
- `/server`: Node.js Express API.
- `/.specs`: Technical specifications, DB schemas, and API contracts.

## Development Rules

- Use **TanStack Table** for all tabular data with column grouping.
- Use **shadcn/ui Skeletons** to manage the 1.5s simulated warehouse latency.
- Ensure all deep links are type-safe using **TanStack Router**.
