"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { AiSettings, AiSettingsUpdate } from "@/domain/ai";
import type { UserRole } from "@/domain/constants";
import type { AllowedEmailInput, AllowedEmailItem } from "@/domain/settings";
import { apiFetch } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useAiSettings() {
  return useQuery({
    queryKey: queryKeys.settings.ai(),
    queryFn: () => apiFetch<AiSettings>("/settings/ai"),
  });
}

export function useUpdateAiSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: AiSettingsUpdate) =>
      apiFetch<AiSettings>("/settings/ai", { method: "PUT", body: JSON.stringify(update) }),
    onSuccess: (settings) => queryClient.setQueryData(queryKeys.settings.ai(), settings),
  });
}

export function useAllowedEmails({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: queryKeys.settings.allowedEmails(),
    queryFn: () => apiFetch<AllowedEmailItem[]>("/settings/allowed-emails"),
    enabled,
  });
}

export function useAddAllowedEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AllowedEmailInput) =>
      apiFetch<AllowedEmailItem[]>("/settings/allowed-emails", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (list) => queryClient.setQueryData(queryKeys.settings.allowedEmails(), list),
  });
}

export function useSetAllowedEmailRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ email, role }: { email: string; role: UserRole }) =>
      apiFetch<AllowedEmailItem[]>(`/settings/allowed-emails/${encodeURIComponent(email)}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
    onSuccess: (list) => queryClient.setQueryData(queryKeys.settings.allowedEmails(), list),
  });
}

export function useRemoveAllowedEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) =>
      apiFetch<AllowedEmailItem[]>(`/settings/allowed-emails/${encodeURIComponent(email)}`, {
        method: "DELETE",
      }),
    onSuccess: (list) => queryClient.setQueryData(queryKeys.settings.allowedEmails(), list),
  });
}
