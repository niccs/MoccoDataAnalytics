# FEAT-04 — Navigation & Layout

## Overview
The app uses a fixed left sidebar navigation with Moco brand styling. The layout is desktop-only (no responsive breakpoints needed). The sidebar carries the real Moco Food Services logo and brand colour `#0058A4`. Active route is highlighted with a white overlay. All pages render inside the `<Outlet />` of the main content area.

---

## Status: Complete (v1)

---

## Key Files

| File | Role |
|---|---|
| `client/src/pages/RootLayout.tsx` | Root layout with sidebar + Outlet |
| `client/src/components/MocoLogo.tsx` | Inline SVG of the real Moco logo |
| `client/src/router.ts` | `createRootRoute({ component: RootLayout })` |
| `client/src/index.css` | CSS custom properties incl. `--primary` brand colour |

---

## Layout Structure

```
┌──────────────────┬────────────────────────────────────────┐
│ [Moco logo]      │                                        │
│ Analytics        │   <Outlet />  (page content)           │
│                  │                                        │
│ ○ Dashboard      │   bg-zinc-50, p-6, overflow-y-auto     │
│ ● Clients        │                                        │
│                  │                                        │
│ w-56, bg-#0058A4 │   flex-1                               │
└──────────────────┴────────────────────────────────────────┘
```

Outer wrapper: `flex h-screen overflow-hidden`

---

## Sidebar (`<aside>`)

```tsx
<aside className="w-56 shrink-0 flex flex-col" style={{ backgroundColor: "#0058A4" }}>
```

### Logo Section
```tsx
<div className="px-5 pt-6 pb-5 border-b border-white/20">
  <MocoLogo className="w-28 h-auto" />
  <p className="text-white/50 text-[10px] mt-2 tracking-widest uppercase font-medium">
    Analytics
  </p>
</div>
```

### Nav Links
```tsx
<nav className="mt-4 flex flex-col gap-1 px-3">
  {navItem("/", "Dashboard", path === "/")}
  {navItem("/clients", "Clients", path.startsWith("/clients"))}
</nav>
```

Active detection uses `useRouterState()`:
```ts
const state = useRouterState();
const path = state.location.pathname;
```

**Active link:** `bg-white/20 text-white`
**Inactive link:** `text-white/60 hover:bg-white/10 hover:text-white`
Both: `flex items-center py-2 px-3 rounded-md text-sm font-medium transition-colors`

---

## Main Content Area

```tsx
<main className="flex-1 overflow-y-auto bg-zinc-50">
  <div className="p-6">
    <Outlet />
  </div>
</main>
```

- `flex-1` fills remaining horizontal space
- `overflow-y-auto` allows vertical scrolling within the main area
- `bg-zinc-50` subtle off-white page background
- `p-6` uniform padding around all page content
- No `max-w` constraint — pages fill the available width

---

## Moco Logo (`MocoLogo.tsx`)

Inline SVG of the real Moco Food Services logo. Source fetched from `https://www.mocofoodservices.com.au/globalassets/sitelogo/moco_logo.svg`. All paths use `fill="white"` so it renders on the dark blue sidebar background.

```tsx
export function MocoLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 452 110" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* M, O, C, O letterforms — white fill */}
      <path fill="white" d="..." />
      ...
    </svg>
  );
}
```

Usage: `<MocoLogo className="w-28 h-auto" />`

---

## Brand Colours

### Sidebar
- Background: `#0058A4` (Moco corporate blue — inline style, not a Tailwind class)
- Logo: white SVG paths
- Active nav: `bg-white/20` (white at 20% opacity)
- Inactive nav: `text-white/60`, hover: `bg-white/10`

### Tailwind CSS Custom Property (shadcn primary)
In `client/src/index.css`:
```css
--primary: oklch(0.43 0.17 258);        /* ≈ #0058A4 */
--primary-foreground: oklch(1 0 0);     /* white */
--ring: oklch(0.43 0.17 258);
```
This makes all shadcn `<Button>` (default variant), focus rings, and other primary-coloured components use Moco blue automatically.

---

## Router Registration

`client/src/router.ts`:
```ts
const rootRoute = createRootRoute({ component: RootLayout });
```

All page routes are children of `rootRoute`:
- `"/"` → `DashboardPage`
- `"/clients"` → `ClientListPage` (with `validateSearch` for filter params)
- `"/clients/$clientId"` → `ClientDetailPage` (ingredient analysis — reached by clicking a menu item row)
- `"/clients/$clientId/menu"` → `ClientMenuPage` (menu items — reached by clicking a dashboard row)

Type-safe router registration:
```ts
declare module "@tanstack/react-router" {
  interface Register { router: typeof router; }
}
```

---

## Future Enhancements

| ID | Enhancement | Notes |
|---|---|---|
| N-01 | Add more nav items | e.g. "Reports", "Territory Map", "Settings" — just add `navItem()` calls |
| N-02 | Nav item icons | Add Lucide icons beside each label (`LayoutDashboard`, `Users`, etc.) |
| N-03 | User avatar / profile | Bottom of sidebar: rep name, avatar, logout button |
| N-04 | Collapsible sidebar | Icon-only mode (w-14) with tooltip labels for dense viewing |
| N-05 | Breadcrumbs | Show path in main header e.g. "Clients / The Melb Skewer House" |
| N-06 | Notification badge | Show count of P1 clients not contacted in 7+ days on nav |
| N-07 | Keyboard shortcut | `G D` → Dashboard, `G C` → Clients (Gmail-style) |
| N-08 | Dark mode | Toggle in sidebar footer; CSS variables already support it via shadcn |
