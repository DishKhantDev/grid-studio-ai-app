"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  resequence,
  type GridStatusAction,
  type TileRegenerateInput,
  type TileUpdateInput,
} from "@/domain/grid-editor";
import type { GridCreateInput, GridDetail, GridListItem, GridVersionDetail } from "@/domain/grids";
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

// ── Grid editor ─────────────────────────────────────────────────────────────────

export function useUpdateTile(gridId: string) {
  return useGridMutation(
    gridId,
    ({ tileId, values }: { tileId: string; values: TileUpdateInput }) =>
      apiFetch<GridDetail>(`/grids/${gridId}/tiles/${tileId}`, {
        method: "PATCH",
        body: JSON.stringify(values),
      }),
    (grid) => grid,
  );
}

export function useRegenerateTile(gridId: string) {
  return useGridMutation(
    gridId,
    ({ tileId, ...options }: TileRegenerateInput & { tileId: string }) =>
      apiFetch<GridDetail>(`/grids/${gridId}/tiles/${tileId}/regenerate`, {
        method: "POST",
        body: JSON.stringify(options),
      }),
    (grid) => grid,
  );
}

export function useTileImage(gridId: string) {
  return useGridMutation(
    gridId,
    ({ tileId, remove = false }: { tileId: string; remove?: boolean }) =>
      apiFetch<GridDetail>(`/grids/${gridId}/tiles/${tileId}/image`, {
        method: remove ? "DELETE" : "POST",
      }),
    (grid) => grid,
  );
}

/**
 * Saves a new profile order. The grid moves at once; if saving fails it moves back.
 */
export function useReorderTiles(gridId: string) {
  const queryClient = useQueryClient();
  const key = queryKeys.grids.detail(gridId);
  return useMutation({
    mutationFn: (tileIds: string[]) =>
      apiFetch<GridDetail>(`/grids/${gridId}/order`, {
        method: "PUT",
        body: JSON.stringify({ tileIds }),
      }),
    onMutate: async (tileIds) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<GridDetail>(key);
      if (previous) {
        queryClient.setQueryData<GridDetail>(key, {
          ...previous,
          directions: previous.directions.map((direction) => {
            if (direction.id !== previous.selectedDirectionId) return direction;
            const sequences = resequence(direction.tiles, tileIds);
            if (!sequences) return direction;
            return {
              ...direction,
              tiles: direction.tiles.map((tile) => ({
                ...tile,
                sequence: sequences.get(tile.id) ?? tile.sequence,
              })),
            };
          }),
        });
      }
      return { previous };
    },
    onError: (_error, _tileIds, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (grid) => queryClient.setQueryData(key, grid),
  });
}

export function useCreateVersion(gridId: string) {
  return useGridMutation(
    gridId,
    (name: string) =>
      apiFetch<GridDetail>(`/grids/${gridId}/versions`, {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    (grid) => grid,
  );
}

export function useGridVersion(gridId: string, versionId: string | null) {
  return useQuery({
    queryKey: [...queryKeys.grids.detail(gridId), "version", versionId],
    queryFn: () => apiFetch<GridVersionDetail>(`/grids/${gridId}/versions/${versionId}`),
    enabled: versionId !== null,
  });
}

export function useRestoreVersion(gridId: string) {
  return useGridMutation(
    gridId,
    (versionId: string) =>
      apiFetch<GridDetail>(`/grids/${gridId}/versions/${versionId}/restore`, { method: "POST" }),
    (grid) => grid,
  );
}

export function useGridStatus(gridId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: GridStatusAction) =>
      apiFetch<GridDetail>(`/grids/${gridId}/status`, {
        method: "POST",
        body: JSON.stringify(action),
      }),
    onSuccess: (grid) => {
      queryClient.setQueryData(queryKeys.grids.detail(gridId), grid);
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.grids.all, "list"] });
      // Approving or sending back changes brand memory and the History page.
      void queryClient.invalidateQueries({ queryKey: queryKeys.history.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.brands.memory(grid.brandId) });
    },
  });
}
