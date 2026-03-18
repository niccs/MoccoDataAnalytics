import { useQuery } from "@tanstack/react-query";
import { getClientDetail } from "../api/clients.ts";

export function useClientDetail(clientId: string) {
  return useQuery({
    queryKey: ["client-detail", clientId],
    queryFn: () => getClientDetail(clientId),
    staleTime: Infinity, // data refreshes nightly — never stale within a session
  });
}
