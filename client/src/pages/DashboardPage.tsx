import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { PERSONAS, type Persona } from "../stores/personas.ts";
import { usePersonaStore } from "../stores/personaStore.ts";
import { useClients } from "../hooks/useClients.ts";
import type { ClientSearchResult } from "../types.ts";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type PaginationState,
} from "@tanstack/react-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { PieChart, Pie, Cell, Tooltip } from "recharts";
import { MapContainer, TileLayer, CircleMarker, Tooltip as LeafletTooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// ── helpers ──────────────────────────────────────────────────────────────────


// ── lead row derivation ───────────────────────────────────────────────────────

interface LeadRow {
  id: string;
  name: string;
  priority: string;
  mocoCurrentSpend: number;   // $ annual
  mocoBasketPct: number;      // % wallet share
  totalClientSpend: number;   // $ annual
  mocoAddressable: number;    // $ annual
  mocoAddressablePct: number; // %
  mocoNonAddressable: number; // $ annual
  mocoUpsell: number;         // $ annual gap opportunity
  monthlyAvg: number;         // $ mocoCurrentSpend / 12
  busyness: number;           // % venue activity indicator
}

function computeLeadRow(c: ClientSearchResult): LeadRow {
  const upsell = Number(c.upside_value);
  const walletPct = c.moco_wallet_share;
  // Total spend: upsell represents the gap (non-Moco addressable portion ~25%)
  const totalClientSpend = Math.round(upsell * 5);
  const mocoCurrentSpend = Math.round(totalClientSpend * (walletPct / 100));
  const mocoAddressablePct = Math.min(85, walletPct + 30);
  const mocoAddressable = Math.round(totalClientSpend * (mocoAddressablePct / 100));
  const mocoNonAddressable = totalClientSpend - mocoAddressable;
  const monthlyAvg = Math.round(mocoCurrentSpend / 12);
  // Busyness: deterministic variation from upside modulo, anchored to priority
  const base = c.priority === "P1" ? 75 : c.priority === "P2" ? 52 : 30;
  const busyness = base + (upsell % 20);
  return {
    id: c.id,
    name: c.name,
    priority: c.priority,
    mocoCurrentSpend,
    mocoBasketPct: walletPct,
    totalClientSpend,
    mocoAddressable,
    mocoAddressablePct,
    mocoNonAddressable,
    mocoUpsell: upsell,
    monthlyAvg,
    busyness,
  };
}

// ── chart data ────────────────────────────────────────────────────────────────

const CATEGORY_DATA = [
  { name: "Moco Patch Spend",       value: 34, color: "#22c55e" },
  { name: "Total Patch",            value: 22, color: "#3b82f6" },
  { name: "Moco Market Share",      value: 18, color: "#f97316" },
  { name: "Moco Addressable Patch", value: 26, color: "#a855f7" },
];

const renderPieLabel = ({
  cx, cy, midAngle, innerRadius, outerRadius, percent,
}: {
  cx?: number; cy?: number; midAngle?: number;
  innerRadius?: number; outerRadius?: number; percent?: number;
}) => {
  if (cx === undefined || cy === undefined || midAngle === undefined ||
      innerRadius === undefined || outerRadius === undefined || percent === undefined) return null;
  const R = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  return (
    <text
      x={cx + r * Math.cos(-midAngle * R)}
      y={cy + r * Math.sin(-midAngle * R)}
      fill="white" textAnchor="middle" dominantBaseline="central"
      fontSize={12} fontWeight={600}
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

// ── component ─────────────────────────────────────────────────────────────────

interface DashboardPageProps {
  persona: Persona;
}

export function DashboardPage({ persona }: DashboardPageProps) {
  const navigate = useNavigate();
  const setRole = usePersonaStore((s) => s.setRole);

  useEffect(() => {
    setRole(persona.role);
  }, [persona.role, setRole]);

  const { data: clients, isLoading } = useClients();

  // ── all hooks must precede any conditional return ─────────────────────────

  const [sorting, setSorting] = useState<SortingState>([{ id: "mocoUpsell", desc: true }]);
  const [allClientsSorting, setAllClientsSorting] = useState<SortingState>([{ id: "mocoUpsell", desc: true }]);
  const [allClientsPagination, setAllClientsPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 15 });

  const leadRows = useMemo<LeadRow[]>(
    () => (clients ?? [])
      .slice()
      .sort((a, b) => Number(b.upside_value) - Number(a.upside_value))
      .slice(0, persona.leadsCount)
      .map(computeLeadRow),
    [clients, persona.leadsCount],
  );

  const remainingRows = useMemo<LeadRow[]>(
    () => (clients ?? [])
      .slice()
      .sort((a, b) => Number(b.upside_value) - Number(a.upside_value))
      .slice(persona.leadsCount)
      .map(computeLeadRow),
    [clients, persona.leadsCount],
  );

  const leadColumns = useMemo<ColumnDef<LeadRow>[]>(() => {
    function sortHeader(label: string) {
      return ({ column }: { column: { getIsSorted: () => false | "asc" | "desc"; toggleSorting: (d: boolean) => void } }) => (
        <button
          className="flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-zinc-900 whitespace-nowrap"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          {label}
          <span className="text-zinc-400">
            {column.getIsSorted() === "asc" ? " ↑" : column.getIsSorted() === "desc" ? " ↓" : " ⇅"}
          </span>
        </button>
      );
    }
    const $ = (v: number) => `$${v.toLocaleString()}`;
    const pct = (v: number) => `${v}%`;
    return [
      {
        accessorKey: "name",
        header: sortHeader("Client Name"),
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-zinc-900 text-xs leading-tight truncate max-w-36">{row.original.name}</p>
            <span className={`inline-block mt-0.5 px-1.5 py-px rounded text-xs font-medium ${
              row.original.priority === "P1" ? "bg-orange-100 text-orange-700" :
              row.original.priority === "P2" ? "bg-zinc-100 text-zinc-600" :
              "bg-white text-zinc-400 border border-zinc-200"}`}>
              {row.original.priority}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "mocoCurrentSpend",
        header: sortHeader("Moco Spend $"),
        cell: ({ getValue }) => <span className="text-xs text-zinc-800">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoBasketPct",
        header: sortHeader("Basket %"),
        cell: ({ getValue }) => <span className="text-xs text-zinc-800">{pct(getValue<number>())}</span>,
      },
      {
        accessorKey: "totalClientSpend",
        header: sortHeader("Total Spend $"),
        cell: ({ getValue }) => <span className="text-xs text-zinc-800">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoAddressable",
        header: sortHeader("Addressable $"),
        cell: ({ getValue }) => <span className="text-xs text-emerald-700 font-medium">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoAddressablePct",
        header: sortHeader("Addressable %"),
        cell: ({ getValue }) => <span className="text-xs text-emerald-700 font-medium">{pct(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoNonAddressable",
        header: sortHeader("Non-Addressable $"),
        cell: ({ getValue }) => <span className="text-xs text-zinc-500">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoUpsell",
        header: sortHeader("Upsell $"),
        cell: ({ getValue }) => <span className="text-xs font-semibold text-indigo-700">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "monthlyAvg",
        header: sortHeader("Monthly Avg $"),
        cell: ({ getValue }) => <span className="text-xs text-zinc-700">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "busyness",
        header: sortHeader("Busyness %"),
        cell: ({ getValue }) => <span className="text-xs text-zinc-700">{pct(getValue<number>())}</span>,
      },
    ];
  }, []);

  const leadTable = useReactTable({
    data: leadRows,
    columns: leadColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const allClientsTable = useReactTable({
    data: remainingRows,
    columns: leadColumns,
    state: { sorting: allClientsSorting, pagination: allClientsPagination },
    onSortingChange: setAllClientsSorting,
    onPaginationChange: setAllClientsPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  // ── early loading return — all hooks already called above ──────────────────

  if (isLoading || !clients) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <div className="grid grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}
        </div>
      </div>
    );
  }

  // Non-hook computations — clients is guaranteed non-null here
  const p1Count = clients.filter((c) => c.priority === "P1").length;
  const topLeads = [...clients]
    .sort((a, b) => Number(b.upside_value) - Number(a.upside_value))
    .slice(0, 5);
  const totalGaps = clients.reduce((s, c) => s + (c.gap_count ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">{persona.name}</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{persona.role} — {persona.territory}</p>
      </div>

      {/* Active Leads Pipeline */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold">Active Leads Pipeline</CardTitle>
          <p className="text-xs text-zinc-400 mt-0.5">Top 10 opportunities — click a row to open client detail · click a column header to sort</p>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              {leadTable.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="bg-zinc-50 hover:bg-zinc-50">
                  {hg.headers.map((h) => (
                    <TableHead key={h.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {leadTable.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => navigate({ to: "/clients/$clientId/menu", params: { clientId: row.original.id } })}
                  className="cursor-pointer hover:bg-zinc-50 transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* All Existing Clients */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold">All Existing Clients</CardTitle>
          <p className="text-xs text-zinc-400 mt-0.5">
            {remainingRows.length} clients — click a row to open client detail · click a column header to sort
          </p>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              {allClientsTable.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="bg-zinc-50 hover:bg-zinc-50">
                  {hg.headers.map((h) => (
                    <TableHead key={h.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {allClientsTable.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => navigate({ to: "/clients/$clientId/menu", params: { clientId: row.original.id } })}
                  className="cursor-pointer hover:bg-zinc-50 transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
        {/* Pagination controls */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100">
          <span className="text-xs text-zinc-500">
            Page {allClientsTable.getState().pagination.pageIndex + 1} of{" "}
            {allClientsTable.getPageCount()} · {remainingRows.length} clients
          </span>
          <div className="flex items-center gap-2">
            <button
              className="px-3 py-1 text-xs rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => allClientsTable.previousPage()}
              disabled={!allClientsTable.getCanPreviousPage()}
            >
              ← Previous
            </button>
            <button
              className="px-3 py-1 text-xs rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => allClientsTable.nextPage()}
              disabled={!allClientsTable.getCanNextPage()}
            >
              Next →
            </button>
          </div>
        </div>
      </Card>

      {/* Charts — 3 columns */}
      <div className="grid grid-cols-3 gap-6">
        {/* Donut */}
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-base">Patch Overview</CardTitle>
            <p className="text-xs text-zinc-400">Moco spend vs addressable market</p>
          </CardHeader>
          <CardContent className="flex flex-col items-center pt-2">
            <PieChart width={200} height={200}>
              <Pie
                data={CATEGORY_DATA}
                cx={100} cy={100}
                innerRadius={60} outerRadius={95}
                dataKey="value"
                labelLine={false}
                label={renderPieLabel}
              >
                {CATEGORY_DATA.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => `${v}%`} />
            </PieChart>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 w-full">
              {CATEGORY_DATA.map((d) => (
                <div key={d.name} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  <span className="text-xs text-zinc-600 truncate">{d.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Persona card */}
        <Card className="flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Daily Notification Feed</CardTitle>
            <p className="text-xs text-zinc-400">Last 24h activity update</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 flex-1">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-full ${persona.avatarColor} flex items-center justify-center text-white font-bold text-lg shrink-0`}>
                {persona.initials}
              </div>
              <div>
                <p className="font-semibold text-zinc-900 text-sm">{persona.fullName}</p>
                <p className="text-xs text-zinc-500">{persona.roleLabel}</p>
                <p className="text-xs text-zinc-400">{persona.territory}</p>
              </div>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Daily, last 24h activity update on focus clients and topics — enabling you to act with speed and insights.
            </p>
            <div>
              <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wide mb-2">System Behaviour</p>
              <ul className="space-y-1.5">
                {[
                  "Proactive tracking of clients and opportunities",
                  "Changes in purchasing behaviour flagged",
                  "Market updates turning insights into impact",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-zinc-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0 mt-1" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Today's focus */}
        <Card className="flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Today's Focus</CardTitle>
            <p className="text-xs text-zinc-400">
              {new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "short" })}
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 flex-1">
            <div className="rounded-lg bg-red-50 border border-red-100 px-3 py-2.5">
              <p className="text-xs font-semibold text-red-600 mb-0.5">{p1Count} Urgent P1 Clients</p>
              <p className="text-xs text-zinc-500">Require contact today to protect revenue</p>
            </div>
            {topLeads[0] && (
              <div className="rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2.5">
                <p className="text-xs font-semibold text-zinc-500 mb-0.5">Top Opportunity</p>
                <p className="text-sm font-semibold text-zinc-900 truncate">{topLeads[0].name}</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  ${Number(topLeads[0].upside_value).toLocaleString()} upside
                  {topLeads[0].top_gaps ? ` · ${topLeads[0].top_gaps}` : ""}
                </p>
              </div>
            )}
            <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2.5">
              <p className="text-xs font-semibold text-emerald-700 mb-0.5">Territory Gap SKUs</p>
              <p className="text-xs text-zinc-500">
                {totalGaps} total gaps across {clients.length} accounts
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Territory Map */}
      <Card>
        <CardHeader className="pb-1">
          <CardTitle className="text-base">Territory Map</CardTitle>
          <p className="text-xs text-zinc-400">Client locations — click a dot to open detail</p>
        </CardHeader>
        <CardContent className="p-0 overflow-hidden rounded-b-lg">
          <MapContainer
            center={[-28.003, 153.426]}
            zoom={13}
            style={{ height: 420, width: "100%" }}
            scrollWheelZoom={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {clients.filter((c) => c.lat && c.lng).map((c) => (
              <CircleMarker
                key={c.id}
                center={[c.lat!, c.lng!]}
                radius={8}
                fillColor={c.priority === "P1" ? "#ef4444" : c.priority === "P2" ? "#f59e0b" : "#94a3b8"}
                color="white"
                weight={1.5}
                fillOpacity={0.9}
                eventHandlers={{ click: () => navigate({ to: "/clients/$clientId", params: { clientId: c.id } }) }}
              >
                <LeafletTooltip>{c.name} — ${Number(c.upside_value).toLocaleString()}</LeafletTooltip>
              </CircleMarker>
            ))}
          </MapContainer>
          <div className="flex gap-5 px-4 py-2 border-t border-zinc-100">
            {(["P1", "P2", "P3"] as const).map((p) => {
              const color = p === "P1" ? "#ef4444" : p === "P2" ? "#f59e0b" : "#94a3b8";
              const label = p === "P1" ? "Hot" : p === "P2" ? "Warm" : "Cold";
              return (
                <div key={p} className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span className="text-xs text-zinc-600">{p} — {label}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Persona wrappers (used by router) ─────────────────────────────────────────

export function SEDashboardPage() {
  return <DashboardPage persona={PERSONAS.SE} />;
}

