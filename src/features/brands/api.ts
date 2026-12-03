"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { BrandDetail, BrandInput, BrandListItem } from "@/domain/brands";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useBrands(status: "active" | "archived" = "active") {
  return useQuery({
    queryKey: queryKeys.brands.list(status),
    queryFn: () => apiFetch<BrandListItem[]>(`/brands?status=${status}`),
  });
}

export function useBrand(brandId: string, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.brands.detail(brandId),
    queryFn: () => apiFetch<BrandDetail>(`/brands/${brandId}`),
    enabled: enabled && Boolean(brandId),
  });
}

export function useCreateBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BrandInput) =>
      apiFetch<{ id: string }>("/brands", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.brands.all }),
  });
}

export function useUpdateBrand(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BrandInput) =>
      apiFetch<BrandDetail>(`/brands/${brandId}`, { method: "PUT", body: JSON.stringify(input) }),
    onSuccess: (brand) => {
      queryClient.setQueryData(queryKeys.brands.detail(brandId), brand);
      return queryClient.invalidateQueries({ queryKey: queryKeys.brands.all });
    },
  });
}

export function useArchiveBrand(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (archived: boolean) =>
      apiFetch<BrandDetail>(`/brands/${brandId}/archive`, {
        method: "POST",
        body: JSON.stringify({ archived }),
      }),
    onSuccess: (brand) => {
      queryClient.setQueryData(queryKeys.brands.detail(brandId), brand);
      return queryClient.invalidateQueries({ queryKey: queryKeys.brands.all });
    },
  });
}

export function useDeleteBrand(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<{ deleted: true }>(`/brands/${brandId}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.brands.detail(brandId) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.brands.all });
    },
  });
}
