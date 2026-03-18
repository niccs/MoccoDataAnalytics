# FEAT-11 — Persona-Aware Dashboard

## Overview
The dashboard is personalised to the logged-in sales rep — every heading, KPI label, notification feed, and lead pipeline table reflects their identity and territory. A lightweight `usePersona` hook provides the active persona (hardcoded now, swappable for real auth later). This feature makes the POC feel like a real tool for a specific rep rather than a generic analytics screen.

---

## Status: Complete (v1 — 3 personas, sidebar switching)

---

## Key Files

| File | Role |
|---|---|
| `client/src/stores/personas.ts` | `PERSONAS` record + `Persona` interface + `PersonaRole` type |
| `client/src/stores/personaStore.ts` | Zustand store — tracks active `PersonaRole`; read by drilldown pages |
| `client/src/pages/DashboardPage.tsx` | Accepts `persona: Persona` prop; drives heading, avatar, notification feed, pipeline slice. Exports `SEDashboardPage` thin wrapper only. |
| `client/src/pages/BDMDashboard.tsx` | Standalone BDM dashboard — dedicated layout with two tables and new-client mock data. Exports `BDMDashboardPage`. |
| `client/src/pages/SalesManagerDashboard.tsx` | SM-specific page (placeholder — full spec in FEAT-13) |
| `client/src/pages/RootLayout.tsx` | Sidebar: 3 persona dashboard links (SE / BDM / SM) |
| `client/src/router.ts` | Routes: `/` → SE, `/dashboard/bdm` → BDM (from BDMDashboard.tsx), `/dashboard/sm` → SM |
| `client/src/pages/ClientDetailPage.tsx` | Reads `personaStore` — hides "Add to Pitch" when `role === "SM"` |

---

## Data Source
- Persona data is **client-side only** — no API call needed at this stage.
- Client list data: `GET /api/clients/search` (same fast-path query as today).
- Future: `GET /api/me` or JWT decode to resolve persona server-side.

---

## Persona Model

```ts
// client/src/personas.ts

export type PersonaRole = "SE" | "AM" | "BDM" | "KAM" | "NSM" | "CSM";

export interface Persona {
  id: string;             // e.g. "felicity"
  name: string;           // e.g. "Felicity"
  fullName: string;       // e.g. "Felicity Chen"
  role: PersonaRole;      // e.g. "SE"
  roleLabel: string;      // e.g. "Sales Executive"
  territory: string;      // e.g. "Surfer Paradise"
  initials: string;       // e.g. "FC"
  avatarColor: string;    // Tailwind bg class e.g. "bg-indigo-600"
  quotaAnnual: number;    // Annual revenue target in $ e.g. 1_200_000
  focus: string;          // One-line daily focus e.g. "Close P1 gaps before EoQ"
}

export const PERSONAS: Record<string, Persona> = {
  felicity: {
    id: "felicity",
    name: "Felicity",
    fullName: "Felicity Chen",
    role: "SE",
    roleLabel: "Sales Executive",
    territory: "Surfer Paradise",
    initials: "FC",
    avatarColor: "bg-indigo-600",
    quotaAnnual: 1_200_000,
    focus: "Close P1 gaps before end of quarter",
  },
  // Add more personas here as the pilot expands
};

export const DEFAULT_PERSONA_ID = "felicity";
```

---

## Auth Stub Hook

```ts
// client/src/hooks/usePersona.ts
import { PERSONAS, DEFAULT_PERSONA_ID, type Persona } from "../personas.ts";

export function usePersona(): Persona {
  // TODO: replace with real auth (e.g. JWT decode, /api/me query)
  const id = DEFAULT_PERSONA_ID;
  return PERSONAS[id]!;
}
```

This hook is the **single seam** for auth. When real login is added, only this file changes — all consuming components stay the same.

---

## Layout / UI

### Dashboard heading (replaces static "Territory Dashboard")
```
┌──────────────────────────────────────────────────┐
│  Felicity                                        │  ← persona.name  (text-2xl bold)
│  SE — Surfer Paradise                            │  ← persona.role + persona.territory (text-sm zinc-500)
└──────────────────────────────────────────────────┘
```

### KPI Cards — personalised subtitles
```
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│ Total Upside     │  │ P1 Clients       │  │ Avg Wallet Share │
│ $XXXk            │  │ N   (red)        │  │ XX%              │
│ across N clients │  │ high-value →     │  │ of Moco spend    │
│ → quota: $X.Xm   │  │ filter P1        │  │ captured         │
└──────────────────┘  └──────────────────┘  └──────────────────┘
```
- Total Upside subtitle shows `quota: $X.Xm` derived from `persona.quotaAnnual`.

### Notification Feed card — persona-driven
```
┌──────────────────────────────────────────────────┐
│ Daily Notification Feed                          │
│ Last 24h activity update                         │
├──────────────────────────────────────────────────┤
│  [FC]  Felicity Chen                             │  ← persona.initials + avatarColor
│        Sales Executive  ·  Surfer Paradise       │
│                                                  │
│  Daily 24h update on focus clients — enabling    │
│  you to act with speed and insights.             │
│                                                  │
│  SYSTEM BEHAVIOUR                                │
│  • Proactive tracking of clients & opportunities │
│  • Changes in purchasing behaviour flagged       │
│  • Market updates turning insights into impact   │
└──────────────────────────────────────────────────┘
```

### Today's Focus card — data-driven + persona context
```
┌──────────────────────────────────────────────────┐
│ Today's Focus            Tuesday, 25 Feb         │
├──────────────────────────────────────────────────┤
│  🔴  N Urgent P1 Clients                         │  ← computed from clients
│      Require contact today to protect revenue    │
│                                                  │
│  ◻   Top Opportunity                             │
│      [Client Name]                               │
│      $X,XXX upside · SKU gap A, SKU gap B        │
│                                                  │
│  🟢  Territory Gap SKUs                          │
│      N total gaps across N accounts              │
└──────────────────────────────────────────────────┘
```

### Active Leads Pipeline table — implemented
Top 10 clients by `upside_value DESC` across all priorities. Per-role filtering (P1 only for BDM, P1+P2 for AM, etc.) is a future enhancement — see P-02 below.

The second table ("All Existing Clients") shows all remaining clients (rank 11+) in a paginated TanStack Table (15 rows/page). Both tables share the same `LeadRow` computed model — see FEAT-01 for column definitions.

---

## Implementation Notes

- `usePersona()` is called once at the top of `DashboardPage` — no prop drilling.
- `personas.ts` lives at `client/src/` root (not in `hooks/`) because it is data, not a hook.
- The `avatarColor` field is a Tailwind class string — applied as `className` on the avatar div, not as an inline style.
- `quotaAnnual` is in raw dollars; display as `$X.Xm` using `(persona.quotaAnnual / 1_000_000).toFixed(1)`.
- Adding a new persona = one entry in `PERSONAS` in `personas.ts`. No other files need changing until the lead table filter is wired.
- When real auth lands, `usePersona` will call `useQuery` or read a JWT; the hook's return type (`Persona`) stays stable.

---

## Type Definitions

```ts
export type PersonaRole = "SE" | "AM" | "BDM" | "KAM" | "NSM" | "CSM";

export interface Persona {
  id: string;
  name: string;
  fullName: string;
  role: PersonaRole;
  roleLabel: string;
  territory: string;
  initials: string;
  avatarColor: string;    // Tailwind bg-* class
  quotaAnnual: number;    // raw dollars
  focus: string;
}
```

---

## Dependencies
- `shadcn/ui` — `Card`, `CardContent`, `CardHeader`, `CardTitle`
- `@tanstack/react-query` — future: `useQuery` for `/api/me`
- No new packages required for the hardcoded stub phase

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| P-01 | Real auth — JWT or session cookie | Swap `usePersona` internals only; all consumers unaffected |
| P-02 | `leadsFilter` + `leadsCount` on Persona | Drives per-role pipeline table behaviour |
| P-03 | `GET /api/me` endpoint | Returns persona fields from DB; no seeding needed if lookup is by email |
| P-04 | Persona switcher (dev-only) | Dropdown in dev toolbar to switch active persona without logging out |
| P-05 | Quota progress bar on KPI card | `(totalUpside / persona.quotaAnnual) * 100` — visual progress toward annual target |
| P-06 | Territory field on `clients_search` | Allows server-side filtering of clients by rep territory |
