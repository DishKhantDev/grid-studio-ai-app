"use client";

import { History, Save, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import type { BrandAssetItem } from "@/domain/assets";
import { VERSION_STATUS_LABELS, type LogoPlacement, type VersionStatus } from "@/domain/constants";
import { formatDay, type GridDetail, type GridTile, type GridVersionItem } from "@/domain/grids";

import { useCreateVersion, useGridVersion, useRestoreVersion } from "../api";
import { GridPreview } from "./grid-preview";
import type { TileLogos } from "./tile-mock";

const STATUS_TONES: Record<VersionStatus, "neutral" | "info" | "success"> = {
  draft: "neutral",
  in_review: "info",
  approved: "success",
  superseded: "neutral",
};

type PreviewProps = {
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
};

type GridVersionsProps = PreviewProps & {
  grid: GridDetail;
  /** The posts being edited now, to compare a version with. */
  currentTiles: GridTile[];
};

/** Saved copies of the grid, newest first: view, compare and restore (Phase 2). */
export function GridVersions({ grid, currentTiles, ...preview }: GridVersionsProps) {
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<GridVersionItem | null>(null);
  const editable = grid.status === "draft";

  return (
    <Card>
      <CardHeader className="items-center">
        <div className="flex flex-col gap-0.5">
          <CardTitle>Versions</CardTitle>
          <p className="text-sm text-ink-muted">
            Saved copies of this grid. Sending for review saves one too.
          </p>
        </div>
        {editable && (
          <Button size="sm" onPress={() => setSaving(true)}>
            <Save aria-hidden />
            Save version
          </Button>
        )}
      </CardHeader>
      {grid.versions.length === 0 ? (
        <CardBody className="flex items-start gap-3 text-base text-ink-muted">
          <History className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
          No versions yet. Save one to keep a copy you can come back to.
        </CardBody>
      ) : (
        <ul className="divide-y divide-line">
          {grid.versions.map((version) => (
            <li key={version.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
              <div className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
                <p className="flex min-w-0 flex-wrap items-center gap-2 text-base text-ink">
                  <span className="text-ink-subtle tabular-nums">v{version.versionNumber}</span>
                  <span className="min-w-0 truncate font-medium">{version.name}</span>
                  <Badge tone={STATUS_TONES[version.status]}>
                    {VERSION_STATUS_LABELS[version.status]}
                  </Badge>
                </p>
                <p className="text-sm text-ink-muted">{versionByline(version)}</p>
              </div>
              <Button size="sm" variant="ghost" onPress={() => setViewing(version)}>
                View
              </Button>
            </li>
          ))}
        </ul>
      )}

      {saving && (
        <SaveVersionDialog
          gridId={grid.id}
          defaultName={`Version ${(grid.versions[0]?.versionNumber ?? 0) + 1}`}
          onClose={() => setSaving(false)}
        />
      )}
      {viewing && (
        <VersionDialog
          gridId={grid.id}
          version={viewing}
          canRestore={editable}
          currentTiles={currentTiles}
          onClose={() => setViewing(null)}
          {...preview}
        />
      )}
    </Card>
  );
}

function versionByline(version: GridVersionItem): string {
  const saved = `Saved by ${version.createdByName ?? "a former designer"} on ${formatDay(version.createdAt)}`;
  if (!version.approvedAt) return `${saved} · ${version.postCount} posts`;
  return `${saved} · Approved by ${version.approvedByName ?? "a former designer"} on ${formatDay(version.approvedAt)}`;
}

function SaveVersionDialog({
  gridId,
  defaultName,
  onClose,
}: {
  gridId: string;
  defaultName: string;
  onClose: () => void;
}) {
  const create = useCreateVersion(gridId);
  const [name, setName] = useState(defaultName);
  const trimmed = name.trim();

  return (
    <DialogModal
      size="sm"
      isOpen
      onOpenChange={(open) => !open && onClose()}
      isDismissable={!create.isPending}
    >
      <Dialog>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!trimmed) return;
            create.mutate(trimmed, {
              onSuccess: () => {
                toast.success("Version saved");
                onClose();
              },
              onError: (error) => toast.error("Version couldn't be saved", error.message),
            });
          }}
        >
          <DialogHeader
            title="Save a version"
            description="Keeps a copy of every post as it is now. You can view or restore it later."
          />
          <DialogBody>
            <TextField
              label="Name"
              value={name}
              onChange={setName}
              maxLength={60}
              isRequired
              autoFocus
              isInvalid={!trimmed}
              errorMessage={!trimmed ? "Enter a name." : undefined}
            />
          </DialogBody>
          <DialogFooter>
            <Button onPress={onClose} isDisabled={create.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isPending={create.isPending}
              isDisabled={!trimmed}
            >
              Save version
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </DialogModal>
  );
}

function VersionDialog({
  gridId,
  version,
  canRestore,
  currentTiles,
  onClose,
  ...preview
}: PreviewProps & {
  gridId: string;
  version: GridVersionItem;
  canRestore: boolean;
  currentTiles: GridTile[];
  onClose: () => void;
}) {
  const detail = useGridVersion(gridId, version.id);
  const restore = useRestoreVersion(gridId);
  const [confirming, setConfirming] = useState(false);

  return (
    <DialogModal size="lg" isOpen onOpenChange={(open) => !open && onClose()}>
      <Dialog>
        <DialogHeader
          title={`v${version.versionNumber} · ${version.name}`}
          description={versionByline(version)}
        />
        <DialogBody>
          {detail.isPending ? (
            <div role="status" aria-label="Loading version" className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="aspect-[3/4]" />
              <Skeleton className="aspect-[3/4]" />
            </div>
          ) : detail.isError ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-md bg-danger-soft px-4 py-3"
            >
              <p className="flex items-start gap-2 text-base text-ink">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                {detail.error.message}
              </p>
              <Button size="sm" onPress={() => void detail.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-medium text-ink">This version</h3>
                <GridPreview
                  tiles={detail.data.tiles}
                  label={`${version.name}: posts in profile order`}
                  {...preview}
                />
              </section>
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-medium text-ink">Current grid</h3>
                <GridPreview
                  tiles={currentTiles}
                  label="Current grid: posts in profile order"
                  {...preview}
                />
              </section>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button onPress={onClose}>Close</Button>
          {canRestore && (
            <Button variant="primary" onPress={() => setConfirming(true)} isDisabled={!detail.data}>
              Restore this version
            </Button>
          )}
        </DialogFooter>
      </Dialog>
      <ConfirmDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title={`Restore ${version.name}?`}
        description="Its posts replace the current ones. Save a version first if you want to keep the current posts."
        confirmLabel="Restore"
        isPending={restore.isPending}
        onConfirm={() =>
          restore.mutate(version.id, {
            onSuccess: () => {
              toast.success(`${version.name} restored`);
              setConfirming(false);
              onClose();
            },
            onError: (error) => toast.error("Version couldn't be restored", error.message),
          })
        }
      />
    </DialogModal>
  );
}
