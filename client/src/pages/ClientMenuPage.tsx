import { useState, useMemo } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { useClients } from "../hooks/useClients.ts";
import { useClientDetail } from "../hooks/useClientDetail.ts";
import type { MenuItem } from "../types.ts";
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
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";

// ── helpers ───────────────────────────────────────────────────────────────────

function parsePrice(price: string): number {
  return parseFloat(price.replace("$", "").trim()) || 0;
}

const CATEGORY_COLOURS: Record<string, string> = {
  Mains: "bg-blue-50 text-blue-700 border-blue-200",
  Sides: "bg-zinc-50 text-zinc-600 border-zinc-200",
  Desserts: "bg-pink-50 text-pink-700 border-pink-200",
  Salads: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Kids: "bg-amber-50 text-amber-700 border-amber-200",
  Appetizers: "bg-purple-50 text-purple-700 border-purple-200",
  Entrees: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

const CATEGORIES = ["All", "Mains", "Sides", "Desserts", "Salads", "Kids", "Appetizers", "Entrees"];

// ── component ─────────────────────────────────────────────────────────────────

export function ClientMenuPage() {
  const { clientId } = useParams({ from: "/clients/$clientId/menu" });
  const navigate = useNavigate();

  // Fast-path: name, wallet share, upside — available immediately from cached dashboard query
  const { data: allClients } = useClients();
  const client = useMemo(
    () => allClients?.find((c) => c.id === clientId),
    [allClients, clientId],
  );

  // Slow-path: operational_data (hours, contact) + menu_items — 1.5s warehouse fetch
  const { data: detail, isLoading: detailLoading } = useClientDetail(clientId);

  const [sorting, setSorting] = useState<SortingState>([{ id: "category", desc: false }]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [categoryFilter, setCategoryFilter] = useState("All");

  const menuItems = useMemo<MenuItem[]>(() => detail?.menu_items ?? [], [detail]);

  const filteredItems = useMemo(
    () =>
      categoryFilter === "All"
        ? menuItems
        : menuItems.filter((item) => item.category === categoryFilter),
    [menuItems, categoryFilter],
  );

  // Predicted total SKU buy: 12% ingredient ratio × 4 weeks monthly estimate
  const predictedBuy = useMemo(() => {
    const totalMenuValue = menuItems.reduce((sum, item) => sum + parsePrice(item.price), 0);
    return Math.round(totalMenuValue * 0.12 * 4);
  }, [menuItems]);

  const columns = useMemo<ColumnDef<MenuItem>[]>(() => {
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

    return [
      {
        accessorKey: "category",
        header: sortHeader("Category"),
        cell: ({ getValue }) => {
          const cat = getValue<string>();
          const colour = CATEGORY_COLOURS[cat] ?? "bg-zinc-50 text-zinc-600 border-zinc-200";
          return (
            <Badge variant="outline" className={`text-xs font-medium border ${colour}`}>
              {cat}
            </Badge>
          );
        },
      },
      {
        accessorKey: "name",
        header: sortHeader("Item Name"),
        cell: ({ getValue }) => (
          <span className="font-medium text-zinc-900 text-sm">{getValue<string>()}</span>
        ),
      },
      {
        accessorKey: "price",
        header: sortHeader("Price"),
        sortingFn: (a, b) =>
          parsePrice(a.original.price) - parsePrice(b.original.price),
        cell: ({ getValue }) => (
          <span className="text-emerald-700 font-medium text-sm">{getValue<string>()}</span>
        ),
      },
      {
        accessorKey: "description",
        header: "Description",
        enableSorting: false,
        cell: ({ getValue }) => {
          const desc = getValue<string>();
          return desc ? (
            <span className="text-zinc-500 text-xs leading-relaxed line-clamp-2 max-w-md">
              {desc}
            </span>
          ) : (
            <span className="text-zinc-300 text-xs">—</span>
          );
        },
      },
    ];
  }, []);

  const table = useReactTable({
    data: filteredItems,
    columns,
    state: { sorting, columnFilters },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  // ── priority badge colours ─────────────────────────────────────────────────

  const priorityClass =
    client?.priority === "P1"
      ? "bg-orange-100 text-orange-700"
      : client?.priority === "P2"
        ? "bg-zinc-100 text-zinc-600"
        : "bg-white text-zinc-400 border border-zinc-200";

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Button
        variant="ghost"
        size="sm"
        className="text-zinc-500 hover:text-zinc-800 -ml-1"
        onClick={() => navigate({ to: "/" })}
      >
        ← Back to Dashboard
      </Button>

      {/* ── Header Card ─────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-5 pb-5">
          {/* Client name + badges */}
          <div className="flex items-start justify-between mb-5">
            <div>
              {client ? (
                <h1 className="text-2xl font-bold text-zinc-900">{client.name}</h1>
              ) : (
                <Skeleton className="h-8 w-64 mb-1" />
              )}
              <div className="flex items-center gap-2 mt-1">
                {client ? (
                  <>
                    <Badge variant="outline" className="text-xs">
                      {client.business_type}
                    </Badge>
                    <Badge className={`text-xs font-semibold ${priorityClass}`}>
                      {client.priority}
                    </Badge>
                  </>
                ) : (
                  <Skeleton className="h-5 w-32" />
                )}
              </div>
            </div>
          </div>

          {/* KPI grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* MOCO Buys % — fast */}
            <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-4 py-3">
              <p className="text-xs text-zinc-400 font-medium mb-0.5">MOCO Buys %</p>
              {client ? (
                <p className="text-lg font-bold text-zinc-900">{client.moco_wallet_share}%</p>
              ) : (
                <Skeleton className="h-7 w-12" />
              )}
            </div>

            {/* Total Potential — fast */}
            <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-4 py-3">
              <p className="text-xs text-zinc-400 font-medium mb-0.5">Total Potential</p>
              {client ? (
                <p className="text-lg font-bold text-emerald-700">
                  ${Number(client.upside_value).toLocaleString()}
                </p>
              ) : (
                <Skeleton className="h-7 w-20" />
              )}
            </div>

            {/* Operating Hours — slow */}
            <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-4 py-3">
              <p className="text-xs text-zinc-400 font-medium mb-0.5">Operating Hours</p>
              {detailLoading ? (
                <Skeleton className="h-5 w-24 mt-1" />
              ) : (
                <p className="text-sm font-semibold text-zinc-800">
                  {detail?.operational_data?.openDays ?? "—"}
                </p>
              )}
            </div>

            {/* Contact Name — slow */}
            <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-4 py-3">
              <p className="text-xs text-zinc-400 font-medium mb-0.5">Contact</p>
              {detailLoading ? (
                <>
                  <Skeleton className="h-4 w-28 mb-1 mt-1" />
                  <Skeleton className="h-3 w-24" />
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-zinc-800 leading-tight">
                    {detail?.operational_data?.contactName ?? "—"}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {detail?.operational_data?.contactPhone ?? ""}
                  </p>
                </>
              )}
            </div>

            {/* Menu Items count — slow */}
            <div className="rounded-lg bg-zinc-50 border border-zinc-100 px-4 py-3">
              <p className="text-xs text-zinc-400 font-medium mb-0.5">Menu Items</p>
              {detailLoading ? (
                <Skeleton className="h-7 w-10 mt-1" />
              ) : (
                <p className="text-lg font-bold text-zinc-900">{menuItems.length}</p>
              )}
            </div>

            {/* Predicted Total SKU Buy — slow */}
            <div className="rounded-lg bg-indigo-50 border border-indigo-100 px-4 py-3">
              <p className="text-xs text-zinc-400 font-medium mb-0.5">Predicted SKU Buy</p>
              {detailLoading ? (
                <Skeleton className="h-7 w-20 mt-1" />
              ) : (
                <p className="text-lg font-bold text-indigo-700">
                  ${predictedBuy.toLocaleString()}<span className="text-xs font-normal text-indigo-400">/mo</span>
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Menu Table ──────────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold">Menu Items</CardTitle>
              <p className="text-xs text-zinc-400 mt-0.5">
                {detailLoading
                  ? "Loading menu…"
                  : `${filteredItems.length} item${filteredItems.length !== 1 ? "s" : ""}${categoryFilter !== "All" ? ` in ${categoryFilter}` : ""} · click a row to view ingredients · click a header to sort`}
              </p>
            </div>
            <Select
              value={categoryFilter}
              onValueChange={(val) => setCategoryFilter(val)}
              disabled={detailLoading}
            >
              <SelectTrigger className="w-36 h-8 text-xs">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-xs">
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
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
              {detailLoading ? (
                // Loading skeleton
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {[120, 220, 60, 340].map((w, j) => (
                      <TableCell key={j} className="px-3 py-2">
                        <Skeleton className={`h-4 w-${w} max-w-full`} style={{ width: w }} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-zinc-400 py-10 text-sm">
                    No menu items found
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="hover:bg-zinc-50/60 cursor-pointer"
                    onClick={() => navigate({ to: "/clients/$clientId", params: { clientId } })}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="px-3 py-2.5">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
