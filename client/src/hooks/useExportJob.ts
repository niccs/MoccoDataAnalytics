import { useQuery } from "@tanstack/react-query";
import { getJob } from "../api/jobs.ts";

export function useExportJob(jobId: string | null) {
  return useQuery({
    queryKey: ["export-job", jobId],
    queryFn: () => getJob(jobId!),
    enabled: !!jobId,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "COMPLETED" || status === "FAILED" ? false : 2000;
    },
  });
}
