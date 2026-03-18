import type { Job } from "./gen/types.gen";
import { api } from "./http.ts";

export async function getJob(id: string): Promise<Job> {
  const res = await api.get<Job>(`/api/jobs/${id}`);
  return res.data;
}
