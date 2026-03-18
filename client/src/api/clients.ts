import type { ClientSearchResult, ClientDetail } from "./gen/types.gen";
import { api } from "./http.ts";

export async function searchClients(
  q: string,
  priority: string,
  type: string,
): Promise<ClientSearchResult[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (priority) params.set("priority", priority);
  if (type) params.set("type", type);
  const res = await api.get<ClientSearchResult[]>(`/api/clients/search?${params}`);
  return res.data;
}

export async function getClientDetail(id: string): Promise<ClientDetail> {
  const res = await api.get<ClientDetail>(`/api/clients/${id}/details`);
  return res.data;
}
