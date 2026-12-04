"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ApprovedGridItem, BrandMemoryView, MemoryRules } from "@/domain/memory";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useBrandMemory(brandId: string) {
  return useQuery({
    queryKey: queryKeys.brands.memory(brandId),
    queryFn: () => apiFetch<BrandMemoryView>(`/brands/${brandId}/memory`),
    enabled: Boolean(brandId),
  });
}

export function useUpdateRules(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rules: MemoryRules) =>
      apiFetch<BrandMemoryView>(`/brands/${brandId}/memory/rules`, {
        method: "PUT",
        body: JSON.stringify({ rules }),
      }),
    onSuccess: (memory) => queryClient.setQueryData(queryKeys.brands.memory(brandId), memory),
  });
}

export function useSuggestionAction(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "dismiss" }) =>
      apiFetch<BrandMemoryView>(`/brands/${brandId}/memory/suggestions/${id}`, {
        method: "POST",
        body: JSON.stringify({ action }),
      }),
    onSuccess: (memory) => queryClient.setQueryData(queryKeys.brands.memory(brandId), memory),
  });
}

/** Approved grids across brands, for the History page. */
export function useApprovedGrids(brandId?: string) {
  return useQuery({
    queryKey: queryKeys.history.list(brandId),
    queryFn: () =>
      apiFetch<ApprovedGridItem[]>(brandId ? `/history?brandId=${brandId}` : "/history"),
  });
}
