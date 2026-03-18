import { Badge } from "@/components/ui/badge.tsx";

const colours: Record<string, string> = {
  P1: "bg-red-100 text-red-700 border-red-200",
  P2: "bg-amber-100 text-amber-700 border-amber-200",
  P3: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <Badge
      variant="outline"
      className={`font-semibold text-xs ${colours[priority] ?? ""}`}
    >
      {priority}
    </Badge>
  );
}
