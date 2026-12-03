"use client";

import { useQuery } from "@tanstack/react-query";

import type { UserRole } from "@/domain/constants";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export type Me = { id: string; name: string; email: string; image: string | null; role: UserRole };

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiFetch<Me>("/me"),
    staleTime: 5 * 60_000,
  });
}

/** True only once we know the user is the admin; hides admin-only actions while loading. */
export function useIsAdmin(): boolean {
  return useMe().data?.role === "admin";
}
