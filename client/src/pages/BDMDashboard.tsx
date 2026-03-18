import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { PERSONAS } from "../stores/personas.ts";
import { usePersonaStore } from "../stores/personaStore.ts";
import { useClients } from "../hooks/useClients.ts";
import type { ClientSearchResult } from "../types.ts";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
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

// ── Types ─────────────────────────────────────────────────────────────────────

interface SoldClientRow {
  id: string;
  name: string;
  priority: string;
  mocoCurrentSpend: number;
  mocoBasketPct: number;
  totalClientSpend: number;
  mocoAddressable: number;
  mocoAddressablePct: number;
  mocoNonAddressable: number;
  mocoUpsell: number;
  monthlyAvg: number;
  busyness: number;
}

interface NewClientRow {
  id: string;
  name: string;
  mocoAddressable: number;
  mocoAddressablePct: number;
  mocoNonAddressable: number;
  mocoUpsell: number;
  busyness: number;
  hasBusynessData: boolean;
  clientInteraction: string;
}

// ── Derivation ────────────────────────────────────────────────────────────────

function computeSoldRow(c: ClientSearchResult): SoldClientRow {
  const upsell = Number(c.upside_value);
  const walletPct = c.moco_wallet_share;
  const totalClientSpend = Math.round(upsell * 5);
  const mocoCurrentSpend = Math.round(totalClientSpend * (walletPct / 100));
  const mocoAddressablePct = Math.min(85, walletPct + 30);
  const mocoAddressable = Math.round(totalClientSpend * (mocoAddressablePct / 100));
  const mocoNonAddressable = totalClientSpend - mocoAddressable;
  const monthlyAvg = Math.round(mocoCurrentSpend / 12);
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

// ── Mock new clients data ($ Basket Size Analysis New Clients) ────────────────
// Source: analysis of menu ingredients vs Moco supply capability.
// * busyness = 40% (assumed average where actual data unavailable).

const NEW_CLIENTS_SEED: NewClientRow[] = [
  { id: "nc-1",  name: "Bumblee Café",                        mocoAddressable: 32053,  mocoAddressablePct: 91,  mocoNonAddressable: 2409,  mocoUpsell: 32053,  busyness: 40, hasBusynessData: false, clientInteraction: "" },
  { id: "nc-2",  name: "Bennys Burger",                       mocoAddressable: 11476,  mocoAddressablePct: 100, mocoNonAddressable: 0,     mocoUpsell: 11476,  busyness: 68, hasBusynessData: true,  clientInteraction: "" },
  { id: "nc-3",  name: "Chevron Tavern",                      mocoAddressable: 28468,  mocoAddressablePct: 100, mocoNonAddressable: 0,     mocoUpsell: 28468,  busyness: 72, hasBusynessData: true,  clientInteraction: "" },
  { id: "nc-4",  name: "Finn McCool's",                       mocoAddressable: 30376,  mocoAddressablePct: 87,  mocoNonAddressable: 4575,  mocoUpsell: 30376,  busyness: 40, hasBusynessData: false, clientInteraction: "" },
  { id: "nc-5",  name: "Surfers Paradise Bistro",             mocoAddressable: 13105,  mocoAddressablePct: 87,  mocoNonAddressable: 1960,  mocoUpsell: 13105,  busyness: 40, hasBusynessData: false, clientInteraction: "" },
  { id: "nc-6",  name: "Hurricanes Grill & Dining",           mocoAddressable: 110926, mocoAddressablePct: 88,  mocoNonAddressable: 14936, mocoUpsell: 110926, busyness: 65, hasBusynessData: true,  clientInteraction: "" },
  { id: "nc-7",  name: "George's Paragon Seafood Restaurant", mocoAddressable: 65661,  mocoAddressablePct: 93,  mocoNonAddressable: 5183,  mocoUpsell: 65661,  busyness: 40, hasBusynessData: false, clientInteraction: "" },
  { id: "nc-8",  name: "Gold Coast Tavern",                   mocoAddressable: 49731,  mocoAddressablePct: 94,  mocoNonAddressable: 2976,  mocoUpsell: 49731,  busyness: 71, hasBusynessData: true,  clientInteraction: "" },
  { id: "nc-9",  name: "Central Lounge Bar and Dining",       mocoAddressable: 40227,  mocoAddressablePct: 100, mocoNonAddressable: 0,     mocoUpsell: 40227,  busyness: 40, hasBusynessData: false, clientInteraction: "" },
  { id: "nc-10", name: "HOTA Café",                           mocoAddressable: 9236,   mocoAddressablePct: 93,  mocoNonAddressable: 104,   mocoUpsell: 9236,   busyness: 40, hasBusynessData: false, clientInteraction: "" },
  { id: "nc-11", name: "Driftwood Social",                    mocoAddressable: 9089,   mocoAddressablePct: 99,  mocoNonAddressable: 118,   mocoUpsell: 9089,   busyness: 40, hasBusynessData: false, clientInteraction: "" },
];

// ── Chart data ────────────────────────────────────────────────────────────────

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

// ── Helpers ───────────────────────────────────────────────────────────────────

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

const strFilter = (
  row: { getValue: (id: string) => unknown },
  columnId: string,
  filterValue: string,
) => {
  if (!filterValue) return true;
  return String(row.getValue(columnId)).toLowerCase().includes(filterValue.toLowerCase());
};

// ── Component ─────────────────────────────────────────────────────────────────

export function BDMDashboardPage() {
  const persona = PERSONAS.BDM;
  const navigate = useNavigate();
  const setRole = usePersonaStore((s) => s.setRole);

  useEffect(() => {
    setRole(persona.role);
  }, [persona.role, setRole]);

  const { data: clients, isLoading } = useClients();

  // ── All hooks before any conditional return ───────────────────────────────

  const [soldSorting, setSoldSorting] = useState<SortingState>([{ id: "mocoUpsell", desc: true }]);
  const [newSorting, setNewSorting] = useState<SortingState>([{ id: "mocoUpsell", desc: true }]);
  const [newFilters, setNewFilters] = useState<ColumnFiltersState>([]);
  const [newClients, setNewClients] = useState<NewClientRow[]>(NEW_CLIENTS_SEED);

  const soldRows = useMemo<SoldClientRow[]>(
    () => (clients ?? [])
      .slice()
      .sort((a, b) => Number(b.upside_value) - Number(a.upside_value))
      .slice(0, 10)
      .map(computeSoldRow),
    [clients],
  );

  const soldColumns = useMemo<ColumnDef<SoldClientRow>[]>(() => {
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
      { accessorKey: "mocoCurrentSpend",  header: sortHeader("Moco Spend $"),      cell: ({ getValue }) => <span className="text-xs text-zinc-800">{$(getValue<number>())}</span> },
      { accessorKey: "mocoBasketPct",      header: sortHeader("Basket %"),          cell: ({ getValue }) => <span className="text-xs text-zinc-800">{pct(getValue<number>())}</span> },
      { accessorKey: "totalClientSpend",   header: sortHeader("Total Spend $"),     cell: ({ getValue }) => <span className="text-xs text-zinc-800">{$(getValue<number>())}</span> },
      { accessorKey: "mocoAddressable",    header: sortHeader("Addressable $"),     cell: ({ getValue }) => <span className="text-xs text-emerald-700 font-medium">{$(getValue<number>())}</span> },
      { accessorKey: "mocoAddressablePct", header: sortHeader("Addressable %"),     cell: ({ getValue }) => <span className="text-xs text-emerald-700 font-medium">{pct(getValue<number>())}</span> },
      { accessorKey: "mocoNonAddressable", header: sortHeader("Non-Addressable $"), cell: ({ getValue }) => <span className="text-xs text-zinc-500">{$(getValue<number>())}</span> },
      { accessorKey: "mocoUpsell",         header: sortHeader("Upsell $"),          cell: ({ getValue }) => <span className="text-xs font-semibold text-indigo-700">{$(getValue<number>())}</span> },
      { accessorKey: "monthlyAvg",         header: sortHeader("Monthly Avg $"),     cell: ({ getValue }) => <span className="text-xs text-zinc-700">{$(getValue<number>())}</span> },
      { accessorKey: "busyness",           header: sortHeader("Busyness %"),        cell: ({ getValue }) => <span className="text-xs text-zinc-700">{pct(getValue<number>())}</span> },
    ];
  }, []);

  const newColumns = useMemo<ColumnDef<NewClientRow>[]>(() => {
    const $ = (v: number) => `$${v.toLocaleString()}`;
    const pct = (v: number) => `${v}%`;
    return [
      {
        accessorKey: "name",
        header: sortHeader("Client Name"),
        filterFn: strFilter as never,
        cell: ({ row }) => (
          <p className="font-semibold text-zinc-900 text-xs leading-tight truncate max-w-48">{row.original.name}</p>
        ),
      },
      {
        accessorKey: "mocoAddressable",
        header: sortHeader("Moco Addressable $"),
        filterFn: strFilter as never,
        cell: ({ getValue }) => <span className="text-xs text-emerald-700 font-medium">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoAddressablePct",
        header: sortHeader("Moco Addressable %"),
        filterFn: strFilter as never,
        cell: ({ getValue }) => <span className="text-xs text-emerald-700 font-medium">{pct(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoNonAddressable",
        header: sortHeader("Non-Addressable $"),
        filterFn: strFilter as never,
        cell: ({ getValue }) => <span className="text-xs text-zinc-500">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "mocoUpsell",
        header: sortHeader("Moco Upsell $"),
        filterFn: strFilter as never,
        cell: ({ getValue }) => <span className="text-xs font-semibold text-indigo-700">{$(getValue<number>())}</span>,
      },
      {
        accessorKey: "clientInteraction",
        header: sortHeader("Client Interaction"),
        filterFn: strFilter as never,
        cell: ({ row }) => (
          <input
            value={row.original.clientInteraction}
            onChange={(e) => {
              const val = e.target.value;
              setNewClients((prev) =>
                prev.map((c) => (c.id === row.original.id ? { ...c, clientInteraction: val } : c)),
              );
            }}
            placeholder="Add note…"
            onClick={(e) => e.stopPropagation()}
            className="w-full min-w-[160px] h-7 px-2 text-xs border border-zinc-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-emerald-300 placeholder:text-zinc-300"
          />
        ),
      },
      {
        accessorKey: "busyness",
        header: sortHeader("Busyness %"),
        filterFn: strFilter as never,
        cell: ({ row }) => (
          <span className="text-xs text-zinc-700">
            {row.original.busyness}%
            {!row.original.hasBusynessData && (
              <span className="text-zinc-400 ml-0.5" title="Defaulted to 40% average">*</span>
            )}
          </span>
        ),
      },
    ];
  }, []);

  const soldTable = useReactTable({
    data: soldRows,
    columns: soldColumns,
    state: { sorting: soldSorting },
    onSortingChange: setSoldSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const newClientsTable = useReactTable({
    data: newClients,
    columns: newColumns,
    state: { sorting: newSorting, columnFilters: newFilters },
    onSortingChange: setNewSorting,
    onColumnFiltersChange: setNewFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  // ── Loading skeleton ───────────────────────────────────────────────────────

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

  // ── Non-hook computations ─────────────────────────────────────────────────

  const p1Count = clients.filter((c) => c.priority === "P1").length;
  const topLead = [...clients].sort((a, b) => Number(b.upside_value) - Number(a.upside_value))[0];
  const totalNewUpsell = newClients.reduce((s, c) => s + c.mocoUpsell, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">{persona.name}</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{persona.roleLabel} — {persona.territory}</p>
      </div>

      {/* Table 1: Top 10 Recently Sold Clients */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold">Top 10 Recently Sold Clients</CardTitle>
          <p className="text-xs text-zinc-400 mt-0.5">
            Top 10 by upsell opportunity — click a row to open client menu · click a column header to sort
          </p>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              {soldTable.getHeaderGroups().map((hg) => (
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
              {soldTable.getRowModel().rows.map((row) => (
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

      {/* Table 2: New Clients — Basket Size Analysis */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold">New Clients — Basket Size Analysis</CardTitle>
          <p className="text-xs text-zinc-400 mt-0.5">
            {newClientsTable.getFilteredRowModel().rows.length} of {newClients.length} prospects ·
            use filters below each column header · <span className="text-zinc-400">*</span> busyness defaulted to 40% avg
          </p>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              {newClientsTable.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="bg-zinc-50 hover:bg-zinc-50">
                  {hg.headers.map((h) => (
                    <TableHead key={h.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
              {/* Filter input row */}
              <TableRow className="bg-zinc-50/80 hover:bg-zinc-50/80">
                {newClientsTable.getHeaderGroups()[0]?.headers.map((h) => (
                  <TableHead key={`f-${h.id}`} className="px-2 py-1.5">
                    <input
                      value={(h.column.getFilterValue() as string) ?? ""}
                      onChange={(e) => h.column.setFilterValue(e.target.value || undefined)}
                      placeholder="Filter…"
                      className="w-full h-6 px-2 text-xs border border-zinc-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-emerald-300 placeholder:text-zinc-300"
                    />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {newClientsTable.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-zinc-50 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="px-3 py-2 whitespace-nowrap">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {newClientsTable.getRowModel().rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={newColumns.length} className="text-center text-xs text-zinc-400 py-8">
                    No prospects match the current filters
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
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
              Daily, last 24h activity update on new logo prospects and opportunities — act with speed and insight.
            </p>
            <div>
              <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wide mb-2">System Behaviour</p>
              <ul className="space-y-1.5">
                {[
                  "Proactive tracking of new logo prospects",
                  "Market signals converting into qualified leads",
                  "Basket size analysis refreshed daily",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-zinc-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1" />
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
            {topLead && (
              <div className="rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2.5">
                <p className="text-xs font-semibold text-zinc-500 mb-0.5">Top Sold Opportunity</p>
                <p className="text-sm font-semibold text-zinc-900 truncate">{topLead.name}</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  ${Number(topLead.upside_value).toLocaleString()} upsell
                  {topLead.top_gaps ? ` · ${topLead.top_gaps}` : ""}
                </p>
              </div>
            )}
            <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2.5">
              <p className="text-xs font-semibold text-emerald-700 mb-0.5">{newClients.length} New Prospects</p>
              <p className="text-xs text-zinc-500">
                ${totalNewUpsell.toLocaleString()} total addressable upsell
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
