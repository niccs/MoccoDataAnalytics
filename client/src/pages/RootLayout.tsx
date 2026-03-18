import { useEffect } from "react";
import { Outlet, Link, useRouterState } from "@tanstack/react-router";
import { MocoLogo } from "../components/MocoLogo.tsx";
import { useExportStore } from "../stores/exportStore.ts";
import { useExportJob } from "../hooks/useExportJob.ts";

export function RootLayout() {
  const state = useRouterState();
  const path = state.location.pathname;

  const { exportJobId, setExportJobId } = useExportStore();

  const { data: exportJob } = useExportJob(exportJobId);

  useEffect(() => {
    if (exportJob?.status === "COMPLETED" && exportJob.result_url) {
      window.location.href = `http://localhost:3001${exportJob.result_url}`;
      setExportJobId(null);
    }
  }, [exportJob, setExportJobId]);

  const navItem = (to: string, label: string, active: boolean) => (
    <Link
      to={to}
      className={`flex items-center py-2 px-3 rounded-md text-sm font-medium transition-colors ${
        active
          ? "bg-white/20 text-white"
          : "text-white/60 hover:bg-white/10 hover:text-white"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside
        className="w-56 shrink-0 flex flex-col"
        style={{ backgroundColor: "#0058A4" }}
      >
        {/* Logo */}
        <div className="px-5 pt-6 pb-5 border-b border-white/20">
          <MocoLogo className="w-28 h-auto" />
          <p className="text-white/50 text-[10px] mt-2 tracking-widest uppercase font-medium">
            Analytics
          </p>
        </div>

        {/* Nav */}
        <nav className="mt-4 flex flex-col gap-1 px-3">
          <p className="text-white/30 text-[10px] uppercase tracking-widest font-medium px-3 pt-1 pb-0.5">
            Personas
          </p>
          {navItem("/", "SE Dashboard", path === "/")}
          {navItem("/dashboard/bdm", "BDM Dashboard", path === "/dashboard/bdm")}
          {navItem("/dashboard/sm", "SM Dashboard", path === "/dashboard/sm")}
        </nav>

        {/* Export progress — persists across navigation */}
        {exportJob && exportJob.status !== "FAILED" && exportJob.status !== "COMPLETED" && (
          <div className="mt-auto px-4 pb-5">
            <p className="text-white/50 text-[10px] uppercase tracking-widest mb-2">
              Exporting CSV
            </p>
            <div className="w-full bg-white/20 rounded-full h-1.5">
              <div
                className="bg-white rounded-full h-1.5 transition-all duration-500"
                style={{ width: `${exportJob.progress ?? 0}%` }}
              />
            </div>
            <p className="text-white/40 text-[10px] mt-1 text-right">
              {exportJob.progress ?? 0}%
            </p>
          </div>
        )}
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-zinc-50">
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
