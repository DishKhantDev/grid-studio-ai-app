"use client";

import { useQuery } from "@tanstack/react-query";

import type { BrandListItem } from "@/domain/brands";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useBrands() {
  return useQuery({
    queryKey: queryKeys.brands.list(),
    queryFn: () => apiFetch<BrandListItem[]>("/brands"),
  });
}
