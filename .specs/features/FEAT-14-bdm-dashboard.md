# FEAT-14 — BDM General Dashboard

## Overview
The Business Development Manager (BDM) dashboard is reached via the "BDM Dashboard" sidebar
link (`/dashboard/bdm`). The BDM focuses on new logo acquisition and high-upside prospect
conversion. Unlike SE, the BDM has a **dedicated standalone page** (`BDMDashboard.tsx`) with
two purpose-built tables: recently sold clients and a new-clients basket-size analysis.

---

## Status: Complete (v2 — dedicated BDMDashboard.tsx, Rodney persona, two-table layout, new clients mock data)

---

## Key Files

| File | Role |
|---|---|
| `client/src/pages/BDMDashboard.tsx` | Standalone BDM dashboard — exports `BDMDashboardPage` |
| `client/src/stores/personas.ts` | `PERSONAS.BDM` config (Rodney Walsh, Queensland, bg-emerald-600) |
| `client/src/router.ts` | Route: `path: "/dashboard/bdm"` → `BDMDashboardPage` (imported from `BDMDashboard.tsx`) |

---

## Route

```
/dashboard/bdm   →   BDMDashboardPage (standalone — does NOT wrap DashboardPage)
```

---

## Persona

```ts
BDM: {
  name: 'Rodney',
  fullName: 'Rodney Walsh',
  role: 'BDM',
  roleLabel: 'BDM General',
  territory: 'Queensland',
  initials: 'RW',
  avatarColor: 'bg-emerald-600',
  quotaAnnual: 800_000,
  leadsCount: 10,
}
```

---

## Dashboard Layout

```
┌─────────────────────────────────────────────────────┐
│  Rodney                                             │
│  BDM General — Queensland                          │
├─────────────────────────────────────────────────────┤
│  Table 1: Top 10 Recently Sold Clients              │
│  (API data — top 10 by upside_value DESC)           │
│  Cols: Client Name · Moco Spend $ · Basket %        │
│        Total Spend $ · Addressable $ · Addressable %│
│        Non-Addressable $ · Upsell $ · Monthly Avg $ │
│        Busyness %                                   │
│  Sortable headers · click row → /clients/:id/menu   │
├─────────────────────────────────────────────────────┤
│  Table 2: New Clients — Basket Size Analysis        │
│  (mock data — 11 Gold Coast prospects)              │
│  Cols: Client Name · Moco Addressable $ ·           │
│        Moco Addressable % · Non-Addressable $ ·     │
│        Moco Upsell $ · Client Interaction (editable)│
│        Busyness % (* = defaulted to 40% avg)        │
│  Filter row beneath each column header              │
│  NOT shown: Moco Current Spend, Basket %, Total $   │
├─────────────────────────────────────────────────────┤
│  Charts (3-col): Patch Overview · Notif Feed ·      │
│  Today's Focus (shows new-prospect count + upsell)  │
├─────────────────────────────────────────────────────┤
│  Territory Map (existing sold clients)              │
└─────────────────────────────────────────────────────┘
```

---

## Table 2 — New Clients Mock Data

Source: `$ Basket Size Analysis New Clients` spreadsheet (Gold Coast venues).
All amounts are annual estimates derived from 8-week ingredient analysis.
`mocoUpsell` equals `mocoAddressable` (new clients have $0 current Moco spend).
Busyness `*` rows default to 40% as per dataset note.

| Client | Moco Addressable $ | Addressable % | Non-Addressable $ | Has Busyness Data |
|---|---|---|---|---|
| Bumblee Café | $32,053 | 91% | $2,409 | No |
| Bennys Burger | $11,476 | 100% | $0 | Yes (68%) |
| Chevron Tavern | $28,468 | 100% | $0 | Yes (72%) |
| Finn McCool's | $30,376 | 87% | $4,575 | No |
| Surfers Paradise Bistro | $13,105 | 87% | $1,960 | No |
| Hurricanes Grill & Dining | $110,926 | 88% | $14,936 | Yes (65%) |
| George's Paragon Seafood Restaurant | $65,661 | 93% | $5,183 | No |
| Gold Coast Tavern | $49,731 | 94% | $2,976 | Yes (71%) |
| Central Lounge Bar and Dining | $40,227 | 100% | $0 | No |
| HOTA Café | $9,236 | 93% | $104 | No |
| Driftwood Social | $9,089 | 99% | $118 | No |

---

## Dashboard Differences vs SE

| Element | SE (`DashboardPage.tsx`) | BDM (`BDMDashboard.tsx`) |
|---|---|---|
| Heading name | Felicity | Rodney |
| Role / territory | SE — Gold Coast North | BDM General — Queensland |
| Avatar colour | indigo | emerald |
| Table 1 | Active Leads Pipeline (top 10) | Top 10 Recently Sold Clients |
| Table 2 | All Existing Clients (paginated, same cols) | New Clients — Basket Size Analysis (different cols + filters + editable interaction) |
| Table 2 columns | Full 10-col set incl. Moco Spend, Basket % | No Moco Current Spend, no Basket %, no Total Spend |
| Table 2 filtering | Sort only | Per-column text filter row + sort |
| Drilldown access | Full | Full (same as SE) |

---

## Drilldown Behaviour

BDM has full access to all drilldown pages — same as SE. `personaStore.role === "BDM"` does
not trigger read-only mode.

---

## Future Enhancements

| ID | Enhancement |
|---|---|
| BDM-01 | Pipeline sorted by "Can Sell" upside first (new logo emphasis) |
| BDM-02 | BDM-specific KPI tiles: new accounts opened, conversion rate, TAM |
| BDM-03 | Prospect-only filter (exclude existing Moco accounts) |
| BDM-04 | New logo target tracker vs quota |
| BDM-05 | Persist Client Interaction notes (local storage or API endpoint) |
| BDM-06 | Add new prospects to the New Clients table via a form |
