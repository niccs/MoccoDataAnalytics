Create a new feature spec file in `.specs/features/` following the established template.

## Step 1 — Determine the next feature number
List existing spec files:
```
ls /Users/880501/Documents/nix/MoccoDataAnalytics/.specs/features/FEAT-*.md
```
Use the next available number (e.g. if FEAT-07 exists, create FEAT-08).

## Step 2 — Ask the user for the feature details
- **Feature name** — short title (e.g. "Territory Map")
- **Status** — one of: `Not started` / `Scaffolded` / `Complete (v1)`
- **Description** — 2–3 sentences on what this feature does and why it matters for sales reps

## Step 3 — Create the spec file
Write `.specs/features/FEAT-XX-<slug>.md` using this structure:

```markdown
# FEAT-XX — <Feature Name>

## Overview
<2–3 sentence description of the feature, its purpose for the sales rep, and which page/component it lives on>

---

## Status: <Not started | Scaffolded | Complete (v1)>

---

## Key Files

| File | Role |
|---|---|
| `path/to/file.tsx` | Description |

---

## Data Source
- API endpoint used, query key, latency path (fast/slow)

---

## Layout / UI
<ASCII wireframe or description of the UI structure>

---

## Implementation Notes
<Key logic, formulas, patterns, or constraints to be aware of>

---

## Type Definitions
<Relevant TypeScript interfaces>

---

## Dependencies
<Libraries/components used>

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| XX-01 | ... | ... |
```

## Step 4 — Update the README index
Add the new feature to the table in `.specs/features/README.md`:
```
| [FEAT-XX-name.md](./FEAT-XX-name.md) | Feature Name — short description | Status |
```
