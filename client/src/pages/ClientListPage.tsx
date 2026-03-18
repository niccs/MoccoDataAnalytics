import { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useFilterStore } from "../stores/filterStore.ts";
import { useExportStore } from "../stores/exportStore.ts";
import { useClients } from "../hooks/useClients.ts";
import { useExportJob } from "../hooks/useExportJob.ts";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import { createExportJob } from "../api/export.ts";
import type { ClientSearchResult } from "../types.ts";
import { Input } from "@/components/ui/input.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Progress } from "@/components/ui/progress.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { PriorityBadge } from "../components/PriorityBadge.tsx";
import { useDebounce } from "../hooks/useDebounce.ts";

const PRIORITY_WEIGHT: Record<string, number> = { P1: 3, P2: 2, P3: 1 };

function upNextScore(c: ClientSearchResult) {
  return (
    Number(c.upside_value) *
    (1 - c.moco_wallet_share / 100) *
    (PRIORITY_WEIGHT[c.priority] ?? 1)
  );
}

export function ClientListPage() {
  const { rawSearch, priority, type, setRawSearch, setPriority, setType } = useFilterStore();
  const navigate = useNavigate();

  const q = useDebounce(rawSearch, 300);

  const { data: clients, isLoading } = useClients(
    q,
    priority === "all" ? "" : priority,
    type === "all" ? "" : type,
  );

  const { exportJobId, setExportJobId } = useExportStore();

  const { data: exportJob } = useExportJob(exportJobId);

  const isExporting = !!exportJobId && exportJob?.status !== "COMPLETED" && exportJob?.status !== "FAILED";

  async function handleExport() {
    const { jobId } = await createExportJob(
      q,
      priority === "all" ? "" : priority,
      type === "all" ? "" : type,
    );
    setExportJobId(jobId);
  }

  const upNext = useMemo(() => {
    if (!clients) return [];
    return [...clients].sort((a, b) => upNextScore(b) - upNextScore(a)).slice(0, 5);
  }, [clients]);

  const columns = useMemo<ColumnDef<ClientSearchResult>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Client",
        cell: ({ row }) => (
          <span className="font-medium text-zinc-900">{row.original.name}</span>
        ),
      },
      {
        accessorKey: "business_type",
        header: "Type",
        cell: ({ getValue }) => (
          <Badge variant="outline" className="text-xs">
            {getValue<string>()}
          </Badge>
        ),
      },
      {
        accessorKey: "priority",
        header: "Priority",
        cell: ({ getValue }) => <PriorityBadge priority={getValue<string>()} />,
      },
      {
        accessorKey: "moco_wallet_share",
        header: "Wallet Share",
        cell: ({ getValue }) => {
          const v = getValue<number>();
          return (
            <div className="flex items-center gap-2 min-w-24">
              <Progress value={v} className="h-2 flex-1" />
              <span className="text-xs text-zinc-500 w-8 text-right">{v}%</span>
            </div>
          );
        },
      },
      {
        accessorKey: "upside_value",
        header: "Upside",
        cell: ({ getValue }) => (
          <span className="font-semibold text-emerald-700">
            ${Number(getValue<number>()).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "top_gaps",
        header: "Pitch These",
        cell: ({ row }) => {
          const gaps = row.original.top_gaps;
          const count = row.original.gap_count ?? 0;
          if (!gaps) return <span className="text-xs text-zinc-400">—</span>;
          const extra = count - 2;
          return (
            <div className="flex flex-wrap gap-1 max-w-52">
              {gaps.split(", ").map((g) => (
                <Badge
                  key={g}
                  variant="outline"
                  className="text-xs border-blue-200 text-blue-700 bg-blue-50"
                >
                  {g}
                </Badge>
              ))}
              {extra > 0 && (
                <span className="text-xs text-zinc-400">+{extra} more</span>
              )}
            </div>
          );
        },
      },
    ],
    [],
  );

  const table = useReactTable({
    data: clients ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      {/* Up Next */}
      <div>
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-widest mb-3">
          Up Next
        </h2>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {isLoading
            ? [0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-28 w-52 shrink-0 rounded-lg" />
              ))
            : upNext.map((c) => (
                <button
                  key={c.id}
                  onClick={() => navigate({ to: "/clients/$clientId", params: { clientId: c.id } })}
                  className="shrink-0 w-52 text-left"
                >
                  <Card className="hover:shadow-md transition-shadow cursor-pointer border-zinc-200">
                    <CardContent className="p-3">
                      <p className="font-semibold text-sm text-zinc-900 truncate">{c.name}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">{c.business_type}</p>
                      <div className="flex items-center justify-between mt-2">
                        <PriorityBadge priority={c.priority} />
                        <span className="text-xs font-bold text-emerald-700">
                          ${Number(c.upside_value).toLocaleString()}
                        </span>
                      </div>
                      {c.top_gaps && (
                        <p className="text-xs text-blue-600 mt-1.5 truncate">
                          Pitch: {c.top_gaps}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </button>
              ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <Input
          placeholder="Search by name or ingredient…"
          value={rawSearch}
          onChange={(e) => setRawSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select value={priority} onValueChange={setPriority}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="P1">P1</SelectItem>
            <SelectItem value="P2">P2</SelectItem>
            <SelectItem value="P3">P3</SelectItem>
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="Restaurant">Restaurant</SelectItem>
            <SelectItem value="Pub">Pub</SelectItem>
            <SelectItem value="Café">Café</SelectItem>
            <SelectItem value="Club">Club</SelectItem>
            <SelectItem value="Takeaway">Takeaway</SelectItem>
            <SelectItem value="Bar">Bar</SelectItem>
          </SelectContent>
        </Select>
        {clients && (
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm text-zinc-400">
              {clients.length} client{clients.length !== 1 ? "s" : ""}
            </span>
            {isExporting ? (
              <div className="flex items-center gap-2 min-w-40">
                <Progress value={exportJob?.progress ?? 0} className="h-2 flex-1" />
                <span className="text-xs text-zinc-500 shrink-0">
                  {exportJob?.progress ?? 0}%
                </span>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={handleExport}
                disabled={exportJob?.status === "FAILED"}
              >
                {exportJob?.status === "FAILED" ? "Export failed" : "Download CSV"}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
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
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {columns.map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="text-center text-zinc-400 py-12">
                    No clients found
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer hover:bg-zinc-50 transition-colors"
                    onClick={() =>
                      navigate({
                        to: "/clients/$clientId",
                        params: { clientId: row.original.id },
                      })
                    }
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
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
