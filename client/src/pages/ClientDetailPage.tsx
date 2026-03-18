import { useMemo } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { usePersonaStore } from "../stores/personaStore.ts";
import { useClientDetail } from "../hooks/useClientDetail.ts";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useState } from "react";
import type { IngredientRow, SkuGap } from "../types.ts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Progress } from "@/components/ui/progress.tsx";
import { Button } from "@/components/ui/button.tsx";
import { PriorityBadge } from "../components/PriorityBadge.tsx";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const STATUS_ORDER: Record<string, number> = {
  "Can Sell": 0,
  "Sells Now": 1,
  "Can't Sell": 2,
};

export function ClientDetailPage() {
  const { clientId } = useParams({ from: "/clients/$clientId" });
  const isReadOnly = usePersonaStore((s) => s.role === "SM");
  const navigate = useNavigate();
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data: client, isLoading } = useClientDetail(clientId);

  const sortedIngredients = useMemo(() => {
    if (!client) return [];
    return [...client.menu_ingredients].sort(
      (a, b) => (STATUS_ORDER[a.mocoStatus] ?? 9) - (STATUS_ORDER[b.mocoStatus] ?? 9),
    );
  }, [client]);

  const ingTotals = useMemo(() => {
    const total = sortedIngredients.reduce((s, r) => s + r.weeklyValue, 0);
    const sells = sortedIngredients
      .filter((r) => r.mocoStatus === "Sells Now")
      .reduce((s, r) => s + r.weeklyValue, 0);
    const could = sortedIngredients
      .filter((r) => r.mocoStatus === "Can Sell")
      .reduce((s, r) => s + r.weeklyValue, 0);
    const cant = sortedIngredients
      .filter((r) => r.mocoStatus === "Can't Sell")
      .reduce((s, r) => s + r.weeklyValue, 0);
    const sellsPct = total > 0 ? Math.round((sells / total) * 100) : 0;
    return { total, sells, could, cant, sellsPct };
  }, [sortedIngredients]);

  const ingredientColumns = useMemo<ColumnDef<IngredientRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Ingredient",
        cell: ({ getValue }) => (
          <span className="font-medium text-zinc-900">{getValue<string>()}</span>
        ),
      },
      {
        accessorKey: "weeklyValue",
        header: "Total Value ($)",
        cell: ({ getValue }) => (
          <span className="text-zinc-700">${getValue<number>().toLocaleString()}</span>
        ),
      },
      {
        id: "mocoSells",
        header: "Moco Sells ($)",
        cell: ({ row }) =>
          row.original.mocoStatus === "Sells Now" ? (
            <span className="font-semibold text-emerald-700">
              ${row.original.weeklyValue.toLocaleString()}
            </span>
          ) : (
            <span className="text-zinc-300">—</span>
          ),
      },
      {
        id: "mocoSellsPct",
        header: "Moco Sells (%)",
        cell: ({ row }) =>
          row.original.mocoStatus === "Sells Now" ? (
            <span className="font-semibold text-emerald-700">100%</span>
          ) : (
            <span className="text-zinc-300">—</span>
          ),
      },
      {
        id: "mocoCould",
        header: "Moco Could ($)",
        cell: ({ row }) =>
          row.original.mocoStatus === "Can Sell" ? (
            <span className="font-semibold text-blue-700">
              ${row.original.weeklyValue.toLocaleString()}
            </span>
          ) : (
            <span className="text-zinc-300">—</span>
          ),
      },
      {
        id: "mocoCant",
        header: "Moco Can't ($)",
        cell: ({ row }) =>
          row.original.mocoStatus === "Can't Sell" ? (
            <span className="font-semibold text-zinc-500">
              ${row.original.weeklyValue.toLocaleString()}
            </span>
          ) : (
            <span className="text-zinc-300">—</span>
          ),
      },
    ],
    [],
  );

  const gapColumns = useMemo<ColumnDef<SkuGap>[]>(
    () => [
      {
        accessorKey: "sku",
        header: "SKU Gap",
        cell: ({ getValue }) => (
          <span className="font-medium text-zinc-900">{getValue<string>()}</span>
        ),
      },
      {
        accessorKey: "potentialMocoSku",
        header: "Potential Moco SKU",
        cell: ({ getValue }) => (
          <Badge variant="outline" className="text-xs font-mono">
            {getValue<string>()}
          </Badge>
        ),
      },
      {
        accessorKey: "potentialWeeklyValue",
        header: "Potential Weekly $",
        cell: ({ getValue }) => (
          <span className="font-semibold text-blue-700">
            ${getValue<number>().toLocaleString()}
          </span>
        ),
      },
      {
        id: "action",
        header: "Action",
        cell: () =>
          isReadOnly ? null : (
            <Button size="sm" variant="default" className="text-xs h-7 bg-blue-600 hover:bg-blue-700">
              Add to Pitch
            </Button>
          ),
      },
    ],
    [isReadOnly],
  );

  const ingredientTable = useReactTable({
    data: sortedIngredients,
    columns: ingredientColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const gapTable = useReactTable({
    data: client?.sku_gaps ?? [],
    columns: gapColumns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate({ to: "/clients" })}
          className="text-sm text-zinc-500 hover:text-zinc-900 mb-2"
        >
          ← Back to Clients
        </button>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-6 w-96" />
        <Skeleton className="h-96 w-full mt-6" />
      </div>
    );
  }

  if (!client) return <p className="text-zinc-500">Client not found.</p>;

  const trendsMonthData = client.purchase_trends.months.map((m, i) => ({
    month: m,
    spend: client.purchase_trends.spend[i] ?? 0,
  }));

  const categoryData = Object.entries(client.purchase_trends.categories).map(
    ([cat, val]) => ({ category: cat, value: val }),
  );

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate({ to: "/clients" })}
        className="text-sm text-zinc-500 hover:text-zinc-900"
      >
        ← Back to Clients
      </button>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">{client.name}</h1>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline">{client.business_type}</Badge>
            <PriorityBadge priority={client.priority} />
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-emerald-700">
            ${Number(client.upside_value).toLocaleString()}
          </p>
          <p className="text-xs text-zinc-400">upside potential</p>
          <div className="flex items-center gap-2 mt-2">
            <Progress value={client.moco_wallet_share} className="h-2 w-32" />
            <span className="text-sm text-zinc-600">{client.moco_wallet_share}% wallet</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="ingredients">
        <TabsList>
          <TabsTrigger value="ingredients">Ingredients & Gaps</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="intel">Intel</TabsTrigger>
        </TabsList>

        {/* Tab 1 — Ingredients & Gaps */}
        <TabsContent value="ingredients" className="space-y-6 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Current Ingredients</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  {ingredientTable.getHeaderGroups().map((hg) => (
                    <TableRow key={hg.id} className="bg-zinc-50">
                      {hg.headers.map((h) => (
                        <TableHead key={h.id} className="font-semibold text-zinc-700">
                          {flexRender(h.column.columnDef.header, h.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {ingredientTable.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                  <TableRow className="bg-zinc-50 font-semibold border-t-2 border-zinc-200">
                    <TableCell className="text-zinc-700">Total</TableCell>
                    <TableCell className="text-zinc-700">${ingTotals.total.toLocaleString()}</TableCell>
                    <TableCell className="text-emerald-700">${ingTotals.sells.toLocaleString()}</TableCell>
                    <TableCell className="text-emerald-700">{ingTotals.sellsPct}%</TableCell>
                    <TableCell className="text-blue-700">${ingTotals.could.toLocaleString()}</TableCell>
                    <TableCell className="text-zinc-500">${ingTotals.cant.toLocaleString()}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-start justify-between pb-2">
              <div>
                <CardTitle className="text-base">SKU Gaps — Opportunity Items</CardTitle>
                <p className="text-xs text-zinc-400 mt-0.5">
                  These are the products driving your upside target
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-400">Annual upside from gaps</p>
                <p className="text-lg font-bold text-emerald-700">
                  ${(client.sku_gaps.reduce((s, g) => s + g.potentialWeeklyValue, 0) * 52).toLocaleString()}
                </p>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  {gapTable.getHeaderGroups().map((hg) => (
                    <TableRow key={hg.id} className="bg-zinc-50">
                      {hg.headers.map((h) => (
                        <TableHead key={h.id} className="font-semibold text-zinc-700">
                          {flexRender(h.column.columnDef.header, h.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {gapTable.getRowModel().rows.map((row) => (
                    <TableRow key={row.id} className="bg-blue-50/40">
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {/* Totals row */}
                  <TableRow className="bg-zinc-50 font-semibold border-t-2 border-zinc-200">
                    <TableCell className="text-zinc-700">Total opportunity</TableCell>
                    <TableCell />
                    <TableCell className="text-blue-700">
                      ${client.sku_gaps.reduce((s, g) => s + g.potentialWeeklyValue, 0).toLocaleString()}/wk
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2 — Trends */}
        <TabsContent value="trends" className="space-y-6 mt-4">
          <div className="grid grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Monthly Spend ($)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={trendsMonthData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />
                    <Bar dataKey="spend" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Spend by Category ($)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={categoryData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tickFormatter={(v) => `$${v}`} />
                    <YAxis type="category" dataKey="category" width={60} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />
                    <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 3 — Intel */}
        <TabsContent value="intel" className="mt-4">
          <div className="grid grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Operational Data</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between border-b py-1">
                  <span className="text-zinc-500">Peak Time</span>
                  <span className="font-medium">{client.operational_data.peak}</span>
                </div>
                <div className="flex justify-between border-b py-1">
                  <span className="text-zinc-500">Trend</span>
                  <span className="font-medium">{client.operational_data.trends}</span>
                </div>
                <div className="flex justify-between border-b py-1">
                  <span className="text-zinc-500">Seating Capacity</span>
                  <span className="font-medium">{client.operational_data.seatingCapacity} seats</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-zinc-500">Open Days</span>
                  <span className="font-medium">{client.operational_data.openDays}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Competitor Intel</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="border-b py-1">
                  <p className="text-zinc-500 text-xs mb-1">Nearby Competitors</p>
                  <div className="flex gap-2 flex-wrap">
                    {client.competitor_intel.nearbyCompetitors.map((c) => (
                      <Badge key={c} variant="secondary" className="text-xs">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="border-b py-1">
                  <p className="text-zinc-500 text-xs mb-1">Recent News</p>
                  <p className="font-medium">{client.competitor_intel.recentNews}</p>
                </div>
                <div className="py-1">
                  <p className="text-zinc-500 text-xs mb-1">Last Scraped</p>
                  <p className="font-medium">{client.competitor_intel.lastScraped}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
