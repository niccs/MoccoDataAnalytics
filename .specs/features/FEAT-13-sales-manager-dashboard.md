# FEAT-13 — Sales Manager Dashboard

## Overview
The Sales Manager (SM) dashboard is reached via the "SM Dashboard" sidebar link (`/dashboard/sm`).
Unlike the SE and BDM dashboards which show individual territory pipelines, the SM view provides
team-level aggregate visibility — quota attainment across reps, full client portfolio rollup,
and territory-level performance metrics.

---

## Status: Scaffolded (placeholder screen live — content TBD)

---

## Key Files

| File | Role |
|---|---|
| `client/src/pages/SalesManagerDashboard.tsx` | SM page component (placeholder) |
| `client/src/stores/personas.ts` | `PERSONAS.SM` config (Marcus Webb, National, bg-orange-600) |
| `client/src/stores/personaStore.ts` | Sets role to `"SM"` on mount → drilldown pages enter read-only mode |
| `client/src/router.ts` | Route: `path: "/dashboard/sm"` |

---

## Route

```
/dashboard/sm   →   SalesManagerDashboard
```

---

## Persona

```ts
SM: {
  name: 'Marcus',
  fullName: 'Marcus Webb',
  role: 'SM',
  roleLabel: 'Sales Manager',
  territory: 'National',
  initials: 'MW',
  avatarColor: 'bg-orange-600',
  quotaAnnual: 0,
  leadsCount: 0,
}
```

---

## Planned Content (to be designed)

| Section | Description |
|---|---|
| Team Pipeline table | All clients across all territories, grouped or sortable by rep |
| Quota Attainment KPIs | Total team revenue vs target; per-rep attainment % |
| Territory Rollup chart | Upside value by territory / business type |
| Rep Leaderboard | Ranked by upsell $ or wallet share gains |
| P1 Alert Summary | Count of P1 clients not yet actioned across the team |

---

## Drilldown Behaviour

When SM navigates to `ClientDetailPage` (`/clients/$clientId`):
- `personaStore.role === "SM"` → read-only mode
- "Add to Pitch" button hidden
- All data tabs (Ingredients & Gaps, Trends, Intel) remain fully visible

---

## Future Enhancements

| ID | Enhancement |
|---|---|
| SM-01 | Full SM dashboard layout (tables, KPI tiles, charts) |
| SM-02 | Per-rep filter on team pipeline table |
| SM-03 | Territory map showing all reps' clients with rep-colour coding |
| SM-04 | Export team pipeline as CSV |
| SM-05 | Date-range selector for quota attainment period |
