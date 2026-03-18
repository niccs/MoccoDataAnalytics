import { createRouter, createRoute, createRootRoute } from "@tanstack/react-router";
import { z } from "zod";
import { RootLayout } from "./pages/RootLayout.tsx";
import { SEDashboardPage } from "./pages/DashboardPage.tsx";
import { BDMDashboardPage } from "./pages/BDMDashboard.tsx";
import { SalesManagerDashboard } from "./pages/SalesManagerDashboard.tsx";
import { ClientListPage } from "./pages/ClientListPage.tsx";
import { ClientDetailPage } from "./pages/ClientDetailPage.tsx";
import { ClientMenuPage } from "./pages/ClientMenuPage.tsx";

const rootRoute = createRootRoute({ component: RootLayout });

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: SEDashboardPage,
});

const bdmDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard/bdm",
  component: BDMDashboardPage,
});

const smDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard/sm",
  component: SalesManagerDashboard,
});

const clientsSearchSchema = z.object({
  priority: z.enum(["P1", "P2", "P3"]).optional(),
  type: z.string().optional(),
});

const clientsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/clients",
  component: ClientListPage,
  validateSearch: clientsSearchSchema,
});

const clientDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/clients/$clientId",
  component: ClientDetailPage,
});

const clientMenuRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/clients/$clientId/menu",
  component: ClientMenuPage,
});

const routeTree = rootRoute.addChildren([
  dashboardRoute,
  bdmDashboardRoute,
  smDashboardRoute,
  clientsRoute,
  clientDetailRoute,
  clientMenuRoute,
]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
