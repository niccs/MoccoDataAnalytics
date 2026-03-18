import { api } from "./http.ts";

export async function createExportJob(
  q: string,
  priority: string,
  type: string,
): Promise<{ jobId: string }> {
  const res = await api.post<{ jobId: string }>("/api/clients/export/jobs", { q, priority, type });
  return res.data;
}
