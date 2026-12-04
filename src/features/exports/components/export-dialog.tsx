"use client";

import { Download, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
} from "@/components/ui/dialog";
import { Radio, RadioGroup } from "@/components/ui/radio-group";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { POST_TYPE_LABELS, VERSION_STATUS_LABELS } from "@/domain/constants";
import {
  EXPORT_KIND_LABELS,
  EXPORT_KINDS,
  exportFileName,
  exportSummary,
  IMAGE_FORMAT_LABELS,
  IMAGE_FORMATS,
  type ExportKind,
  type ImageFormat,
} from "@/domain/exports";
import type { GridDetail } from "@/domain/grids";
import { useGridVersion } from "@/features/grids/api";

import { startDownload, useCreateExport } from "../api";

const KIND_HINTS: Record<ExportKind, string> = {
  grid: "The whole profile grid in one image, for planning. Not for posting.",
  posts: "Every post at its own size, in one ZIP file.",
  post: "A single post at its own size.",
  pdf: "Direction, grid preview and notes for each post, to share with the team or client.",
};

const PENDING_MESSAGES: Record<ExportKind, string> = {
  grid: "Drawing the grid preview.",
  posts: "Drawing the posts.",
  post: "Drawing the post.",
  pdf: "Making the PDF brief.",
};

/** The version picked first: the approved one if there is one, else the newest. */
export function defaultExportVersion(grid: GridDetail): string | null {
  return (
    grid.versions.find((version) => version.status === "approved")?.id ??
    grid.versions[0]?.id ??
    null
  );
}

/**
 * Export (Phase 4, brief section 8). Exports are made from saved versions, and the dialog
 * shows the size, format and file name before anything is made.
 */
export function ExportDialog({
  grid,
  brandName,
  isOpen,
  onOpenChange,
}: {
  grid: GridDetail;
  brandName: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const [versionId, setVersionId] = useState(() => defaultExportVersion(grid));
  const [kind, setKind] = useState<ExportKind>("grid");
  const [format, setFormat] = useState<ImageFormat>("png");
  const [tileId, setTileId] = useState<string | null>(null);
  const version = useGridVersion(grid.id, versionId);
  const create = useCreateExport(grid.id);

  const versionItem = grid.versions.find((item) => item.id === versionId) ?? null;
  const tiles = [...(version.data?.tiles ?? [])].sort((a, b) => a.sequence - b.sequence);
  const chosenTile = tiles.find((tile) => tile.id === tileId) ?? null;
  const posts = kind === "post" ? (chosenTile ? [chosenTile] : []) : tiles;
  const needsPost = kind === "post" && !chosenTile;
  const ready = versionItem && version.data && !needsPost;

  function close(open: boolean) {
    if (create.isPending) return;
    if (!open) create.reset();
    onOpenChange(open);
  }

  async function run() {
    if (!versionItem) return;
    try {
      const item = await create.mutateAsync({
        versionId: versionItem.id,
        kind,
        format,
        tileId: kind === "post" ? (chosenTile?.id ?? undefined) : undefined,
      });
      startDownload(item);
      toast.success("Export ready", item.fileName);
      close(false);
    } catch {
      // Shown in the dialog, so the choices stay as they are.
    }
  }

  return (
    <DialogModal isOpen={isOpen} onOpenChange={close} isDismissable={!create.isPending}>
      <Dialog>
        <DialogHeader
          title="Export"
          description="Exports are made from a saved version, so each file matches a version you can open again."
        />
        {grid.versions.length === 0 ? (
          <DialogBody>
            <p className="text-base text-ink-muted">
              Save a version first, from Versions below the grid. Sending the grid for review saves
              one too.
            </p>
          </DialogBody>
        ) : (
          <DialogBody className="flex flex-col gap-5">
            <Select
              label="Version"
              selectedKey={versionId}
              onSelectionChange={(key) => {
                setVersionId(key === null ? null : String(key));
                setTileId(null);
              }}
              isDisabled={create.isPending}
              description={
                versionItem && versionItem.status !== "approved"
                  ? "This version isn't approved, so file names end in “draft”."
                  : undefined
              }
            >
              {grid.versions.map((item) => (
                <SelectItem
                  key={item.id}
                  id={item.id}
                  textValue={`${item.name}, ${VERSION_STATUS_LABELS[item.status]}`}
                >
                  <span className="truncate">
                    <span className="text-ink-subtle tabular-nums">v{item.versionNumber}</span>{" "}
                    {item.name} · {VERSION_STATUS_LABELS[item.status]}
                  </span>
                </SelectItem>
              ))}
            </Select>

            <RadioGroup
              label="What to export"
              value={kind}
              onChange={(value) => setKind(value as ExportKind)}
              isDisabled={create.isPending}
            >
              {EXPORT_KINDS.map((option) => (
                <Radio key={option} value={option} hint={KIND_HINTS[option]}>
                  {EXPORT_KIND_LABELS[option]}
                </Radio>
              ))}
            </RadioGroup>

            {kind === "post" && (
              <Select
                label="Post"
                placeholder={version.isPending ? "Loading posts…" : "Choose a post"}
                selectedKey={tileId}
                onSelectionChange={(key) => setTileId(key === null ? null : String(key))}
                isDisabled={create.isPending || tiles.length === 0}
                isRequired
              >
                {tiles.map((tile) => {
                  const label = `Post ${tile.sequence} · ${POST_TYPE_LABELS[tile.postType]}${
                    tile.visualBrief?.label || tile.topic
                      ? ` · ${tile.visualBrief?.label || tile.topic}`
                      : ""
                  }`;
                  return (
                    <SelectItem key={tile.id} id={tile.id} textValue={label}>
                      <span className="truncate">{label}</span>
                    </SelectItem>
                  );
                })}
              </Select>
            )}

            {kind !== "pdf" && (
              <RadioGroup
                label="Format"
                orientation="horizontal"
                value={format}
                onChange={(value) => setFormat(value as ImageFormat)}
                isDisabled={create.isPending}
                description="PNG keeps every detail. JPG files are smaller."
              >
                {IMAGE_FORMATS.map((option) => (
                  <Radio key={option} value={option}>
                    {IMAGE_FORMAT_LABELS[option]}
                  </Radio>
                ))}
              </RadioGroup>
            )}

            <dl className="flex flex-col gap-3 rounded-md bg-surface-muted px-4 py-3 text-base">
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm text-ink-muted">Size and format</dt>
                <dd className="text-ink">
                  {version.isPending ? (
                    <Skeleton className="h-5 w-48" />
                  ) : version.isError ? (
                    "The version couldn't load."
                  ) : needsPost ? (
                    "Choose a post to see its size."
                  ) : (
                    exportSummary(kind, format, posts)
                  )}
                </dd>
              </div>
              {versionItem && !needsPost && (
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-sm text-ink-muted">File name</dt>
                  <dd className="font-mono text-sm break-all text-ink">
                    {exportFileName({
                      brandName,
                      periodStart: grid.periodStart,
                      kind,
                      format,
                      versionNumber: versionItem.versionNumber,
                      status: versionItem.status,
                      sequence: chosenTile?.sequence,
                    })}
                  </dd>
                </div>
              )}
            </dl>

            {create.isPending && (
              <p role="status" className="text-sm text-ink-muted">
                {PENDING_MESSAGES[kind]} This takes a few seconds.
              </p>
            )}
            {create.error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md bg-danger-soft px-4 py-3"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                <p className="text-base text-ink">{create.error.message}</p>
              </div>
            )}
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="secondary" onPress={() => close(false)} isDisabled={create.isPending}>
            {grid.versions.length === 0 ? "Close" : "Cancel"}
          </Button>
          {grid.versions.length > 0 && (
            <Button
              variant="primary"
              onPress={() => void run()}
              isPending={create.isPending}
              isDisabled={!ready}
            >
              <Download aria-hidden />
              Export
            </Button>
          )}
        </DialogFooter>
      </Dialog>
    </DialogModal>
  );
}
