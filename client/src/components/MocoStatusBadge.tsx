import { Badge } from "@/components/ui/badge.tsx";

const colours: Record<string, string> = {
  "Sells Now": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Can Sell": "bg-blue-100 text-blue-700 border-blue-200",
  "Can't Sell": "bg-zinc-100 text-zinc-500 border-zinc-200",
};

export function MocoStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium ${colours[status] ?? ""}`}
    >
      {status}
    </Badge>
  );
}
