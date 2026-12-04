"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import type { AssetUpdate, BrandAssetItem, UploadTicket } from "@/domain/assets";
import type { AssetKind, LogoVariant } from "@/domain/constants";
import { checkUpload } from "@/domain/uploads";
import { apiFetch, ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

export function useAssets(brandId: string) {
  return useQuery({
    queryKey: queryKeys.brands.assets(brandId),
    queryFn: () => apiFetch<BrandAssetItem[]>(`/brands/${brandId}/assets`),
    enabled: Boolean(brandId),
  });
}

export function useUpdateAsset(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assetId, update }: { assetId: string; update: AssetUpdate }) =>
      apiFetch<BrandAssetItem>(`/brands/${brandId}/assets/${assetId}`, {
        method: "PATCH",
        body: JSON.stringify(update),
      }),
    onSuccess: (asset) => {
      queryClient.setQueryData<BrandAssetItem[]>(queryKeys.brands.assets(brandId), (list) =>
        list?.map((item) => (item.id === asset.id ? asset : item)),
      );
      // Logo status affects whether the brand is ready for a grid.
      return queryClient.invalidateQueries({ queryKey: queryKeys.brands.detail(brandId) });
    },
  });
}

export function useDeleteAsset(brandId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assetId: string) =>
      apiFetch<{ deleted: true }>(`/brands/${brandId}/assets/${assetId}`, { method: "DELETE" }),
    onSuccess: (_, assetId) => {
      queryClient.setQueryData<BrandAssetItem[]>(queryKeys.brands.assets(brandId), (list) =>
        list?.filter((item) => item.id !== assetId),
      );
      return queryClient.invalidateQueries({ queryKey: queryKeys.brands.detail(brandId) });
    },
  });
}

// ── Uploads ────────────────────────────────────────────────────────────────────

export type UploadOptions = {
  kind: AssetKind;
  logoVariant?: LogoVariant;
  fontRightsConfirmed?: boolean;
};

export type UploadItem = {
  id: string;
  fileName: string;
  size: number;
  /** 0–100 while sending the file. */
  progress: number;
  state: "uploading" | "processing" | "done" | "error";
  error?: string;
  file: File;
  options: UploadOptions;
};

/** Sends the file straight to storage with progress, so large files skip our server. */
function sendFile(ticket: UploadTicket, file: File, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", ticket.url);
    for (const [name, value] of Object.entries(ticket.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error("The file couldn't be sent to storage. Try again."));
    xhr.onerror = () =>
      reject(new Error("Can't reach storage. Check your connection and try again."));
    xhr.send(file);
  });
}

/** A browser may report an empty type (for fonts especially); fall back to the extension. */
export function contentTypeOf(file: File): string {
  if (file.type) return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase();
  const byExtension: Record<string, string> = {
    ttf: "font/ttf",
    otf: "font/otf",
    woff2: "font/woff2",
    svg: "image/svg+xml",
    pdf: "application/pdf",
  };
  return (extension && byExtension[extension]) || "application/octet-stream";
}

/**
 * Uploads one file as a brand asset: an upload link, the file straight to storage, then the
 * server checks it and makes a thumbnail. Progress reaches 100 once the file is in storage.
 * Throws with a message to show when the file is refused or the upload fails.
 */
export async function uploadAssetFile(
  brandId: string,
  file: File,
  options: UploadOptions,
  onProgress: (percent: number) => void = () => undefined,
): Promise<BrandAssetItem> {
  const contentType = contentTypeOf(file);
  const check = checkUpload(options.kind, { type: contentType, size: file.size });
  if (!check.ok) throw new Error(check.reason);
  const ticket = await apiFetch<UploadTicket>(`/brands/${brandId}/assets/uploads`, {
    method: "POST",
    body: JSON.stringify({ kind: options.kind, fileName: file.name, contentType, size: file.size }),
  });
  await sendFile(ticket, file, (progress) => onProgress(Math.min(progress, 99)));
  onProgress(100);
  return apiFetch<BrandAssetItem>(`/brands/${brandId}/assets`, {
    method: "POST",
    body: JSON.stringify({
      key: ticket.key,
      kind: options.kind,
      fileName: file.name,
      logoVariant: options.logoVariant ?? null,
      fontRightsConfirmed: options.fontRightsConfirmed,
    }),
  });
}

/**
 * Upload queue for one brand: each file asks for an upload link, goes straight to storage,
 * then the server checks it and makes a thumbnail. Failed files stay in the list to retry.
 */
export function useAssetUploads(brandId: string) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<UploadItem[]>([]);

  const patch = useCallback(
    (id: string, change: Partial<UploadItem>) =>
      setItems((list) => list.map((item) => (item.id === id ? { ...item, ...change } : item))),
    [],
  );

  const run = useCallback(
    async (item: UploadItem) => {
      const { file, options } = item;
      const check = checkUpload(options.kind, { type: contentTypeOf(file), size: file.size });
      if (!check.ok) {
        patch(item.id, { state: "error", error: check.reason });
        return;
      }
      try {
        patch(item.id, { state: "uploading", progress: 0, error: undefined });
        const asset = await uploadAssetFile(brandId, file, options, (progress) =>
          patch(item.id, progress < 100 ? { progress } : { state: "processing", progress }),
        );
        queryClient.setQueryData<BrandAssetItem[]>(queryKeys.brands.assets(brandId), (list) =>
          list ? [asset, ...list] : [asset],
        );
        patch(item.id, { state: "done" });
      } catch (error) {
        patch(item.id, {
          state: "error",
          error:
            error instanceof ApiClientError || error instanceof Error
              ? error.message
              : "The upload failed. Try again.",
        });
      }
    },
    [brandId, patch, queryClient],
  );

  const upload = useCallback(
    async (files: File[], options: UploadOptions) => {
      const added: UploadItem[] = files.map((file) => ({
        id: crypto.randomUUID(),
        fileName: file.name,
        size: file.size,
        progress: 0,
        state: "uploading",
        file,
        options,
      }));
      setItems((list) => [...added, ...list]);
      // Three at a time keeps the browser responsive with large batches.
      const queue = [...added];
      const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) await run(next);
      });
      await Promise.all(workers);
      await queryClient.invalidateQueries({ queryKey: queryKeys.brands.detail(brandId) });
    },
    [brandId, queryClient, run],
  );

  const retry = useCallback(
    async (id: string) => {
      const item = items.find((entry) => entry.id === id);
      if (item) await run(item);
      await queryClient.invalidateQueries({ queryKey: queryKeys.brands.detail(brandId) });
    },
    [brandId, items, queryClient, run],
  );

  const dismiss = useCallback(
    (id: string) => setItems((list) => list.filter((item) => item.id !== id)),
    [],
  );

  const clearFinished = useCallback(
    () => setItems((list) => list.filter((item) => item.state !== "done")),
    [],
  );

  return { items, upload, retry, dismiss, clearFinished };
}
