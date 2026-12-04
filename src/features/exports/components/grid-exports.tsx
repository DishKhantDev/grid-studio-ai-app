"use client";

import { Download, FileDown, RefreshCw, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { EXPORT_KIND_LABELS, formatBytes, formatSize, type ExportItem } from "@/domain/exports";
import { formatDay } from "@/domain/grids";

import { startDownload, useExports } from "../api";

function details(item: ExportItem): string {
  return [
    EXPORT_KIND_LABELS[item.kind],
    item.width && item.height ? formatSize({ width: item.width, height: item.height }) : null,
    item.format.toUpperCase(),
    formatBytes(item.sizeBytes),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Files made from this grid's saved versions, newest first, ready to download again. */
export function GridExports({ gridId, onExport }: { gridId: string; onExport: () => void }) {
  const exports = useExports(gridId);
  const [downloading, setDownloading] = useState<string | null>(null);

  // Download links expire after a while, so a fresh one is fetched at the moment of download.
  async function download(item: ExportItem) {
    setDownloading(item.id);
    try {
      const fresh = await exports.refetch();
      const current = fresh.data?.find((entry) => entry.id === item.id);
      if (!current) throw new Error("This export is no longer available.");
      startDownload(current);
    } catch (error) {
      toast.error(
        "The download didn't start",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card>
      <CardHeader className="items-center">
        <div className="flex flex-col gap-0.5">
          <CardTitle>Exports</CardTitle>
          <p className="text-sm text-ink-muted">
            Files made from saved versions, kept here so anyone on the team can download them again.
          </p>
        </div>
        <Button size="sm" onPress={onExport}>
          <Download aria-hidden />
          Export
        </Button>
      </CardHeader>
      {exports.isPending ? (
        <ul aria-label="Loading exports" className="divide-y divide-line">
          {[0, 1].map((index) => (
            <li key={index} className="flex flex-col gap-2 px-5 py-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </li>
          ))}
        </ul>
      ) : exports.isError ? (
        <CardBody>
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <p className="flex flex-1 basis-60 items-start gap-2 text-base text-ink">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
              Exports couldn&rsquo;t load. {exports.error.message}
            </p>
            <Button size="sm" onPress={() => exports.refetch()} isPending={exports.isRefetching}>
              <RefreshCw aria-hidden />
              Try again
            </Button>
          </div>
        </CardBody>
      ) : exports.data.length === 0 ? (
        <CardBody className="flex items-start gap-3 text-base text-ink-muted">
          <FileDown className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
          No exports yet. Export the grid preview, the posts or a PDF brief from a saved version.
        </CardBody>
      ) : (
        <ul className="divide-y divide-line">
          {exports.data.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
              <div className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
                <p className="font-mono text-sm break-all text-ink">{item.fileName}</p>
                <p className="text-sm text-ink-muted">{details(item)}</p>
                <p className="text-sm text-ink-muted">
                  {item.versionName ? `${item.versionName} · ` : ""}
                  {item.createdByName ? `By ${item.createdByName} on ` : "On "}
                  {formatDay(item.createdAt)}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onPress={() => void download(item)}
                isPending={downloading === item.id}
                aria-label={`Download ${item.fileName}`}
              >
                <Download aria-hidden />
                Download
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
