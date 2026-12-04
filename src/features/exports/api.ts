"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ExportCreateInput, ExportItem } from "@/domain/exports";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useExports(gridId: string) {
  return useQuery({
    queryKey: queryKeys.grids.exports(gridId),
    queryFn: () => apiFetch<ExportItem[]>(`/grids/${gridId}/exports`),
  });
}

export function useCreateExport(gridId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ExportCreateInput) =>
      apiFetch<ExportItem>(`/grids/${gridId}/exports`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.grids.exports(gridId) }),
  });
}

/** Starts a download in the browser. The link's response names the file. */
export function startDownload(item: Pick<ExportItem, "downloadUrl" | "fileName">) {
  const link = document.createElement("a");
  link.href = item.downloadUrl;
  link.download = item.fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}
