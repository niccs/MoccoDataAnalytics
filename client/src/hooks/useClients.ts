import { useQuery } from "@tanstack/react-query";
import { searchClients } from "../api/clients.ts";

export function useClients(q = "", priority = "", type = "") {
  return useQuery({
    queryKey: ["clients", q, priority, type],
    queryFn: () => searchClients(q, priority, type),
  });
}
