"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { GridCreateInput, GridDetail, GridListItem } from "@/domain/grids";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useGrids({ brandId, limit }: { brandId?: string; limit?: number } = {}) {
  const params = new URLSearchParams();
  if (brandId) params.set("brandId", brandId);
  if (limit) params.set("limit", String(limit));
  return useQuery({
    queryKey: [...queryKeys.grids.list({ brandId }), limit ?? "all"],
    queryFn: () => apiFetch<GridListItem[]>(`/grids?${params}`),
  });
}

export function useGrid(gridId: string) {
  return useQuery({
    queryKey: queryKeys.grids.detail(gridId),
    queryFn: () => apiFetch<GridDetail>(`/grids/${gridId}`),
  });
}

export function useCreateGrid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GridCreateInput) =>
      apiFetch<{ id: string }>("/grids", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.grids.all }),
        // Brand lists show grid counts.
        queryClient.invalidateQueries({ queryKey: queryKeys.brands.all }),
      ]),
  });
}

/** Generation also changes AI spend, so Settings refetches afterwards. */
function useGridMutation<TInput, TResult>(
  gridId: string,
  request: (input: TInput) => Promise<TResult>,
  toGrid: (result: TResult) => GridDetail,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (result) => {
      queryClient.setQueryData(queryKeys.grids.detail(gridId), toGrid(result));
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.grids.all, "list"] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.ai() });
    },
  });
}

type GenerateOptions = { useTemplates?: boolean };

export function useGenerateDirections(gridId: string) {
  return useGridMutation(
    gridId,
    (options: GenerateOptions) =>
      apiFetch<GridDetail>(`/grids/${gridId}/directions`, {
        method: "POST",
        body: JSON.stringify(options),
      }),
    (grid) => grid,
  );
}

export function useGeneratePlans(gridId: string) {
  return useGridMutation(
    gridId,
    (options: GenerateOptions & { directionIds?: string[] }) =>
      apiFetch<{ grid: GridDetail; failed: number }>(`/grids/${gridId}/plans`, {
        method: "POST",
        body: JSON.stringify(options),
      }),
    (result) => result.grid,
  );
}

export function useSelectDirection(gridId: string) {
  return useGridMutation(
    gridId,
    (directionId: string) =>
      apiFetch<GridDetail>(`/grids/${gridId}/selection`, {
        method: "POST",
        body: JSON.stringify({ directionId }),
      }),
    (grid) => grid,
  );
}
