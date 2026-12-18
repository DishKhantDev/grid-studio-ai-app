"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
} from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { TILE_ATTRIBUTE_LABELS, TILE_ATTRIBUTES, type TileAttribute } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";
import { ApiClientError } from "@/lib/api/client";

import { useRegenerateTile } from "../api";

type RegenerateDialogProps = {
  gridId: string;
  tile: GridTile;
  /** True when this post was planned with templates: regenerate with templates too. */
  templates: boolean;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/**
 * Plan one post again (Q17). The designer picks what to keep and can add a note; locked
 * parts are always kept. A new background removes the post's AI image, and so does a new
 * headline or product when the image has them drawn in.
 */
export function RegenerateDialog({
  gridId,
  tile,
  templates,
  isOpen,
  onOpenChange,
}: RegenerateDialogProps) {
  const regenerate = useRegenerateTile(gridId);
  const [keep, setKeep] = useState<TileAttribute[]>(tile.lockedAttributes);
  const [note, setNote] = useState("");
  const kept = new Set([...keep, ...tile.lockedAttributes]);
  const nothingToChange = TILE_ATTRIBUTES.every((part) => kept.has(part));
  const pictureLocked = tile.aiImageComplete && tile.lockedAttributes.includes("background");
  // Words the app writes can change without touching the picture.
  const redraws =
    tile.aiImageComplete && !(kept.has("asset") && (tile.aiImageNeedsText || kept.has("content")));
  const dropsImage = !!tile.aiImageUrl && !pictureLocked && (!kept.has("background") || redraws);

  function close(open: boolean) {
    if (regenerate.isPending) return;
    if (!open) regenerate.reset();
    onOpenChange(open);
  }

  async function run(useTemplates = templates) {
    try {
      await regenerate.mutateAsync({
        tileId: tile.id,
        keep: [...kept],
        note: note.trim() || null,
        useTemplates,
      });
      toast.success(`Post ${tile.sequence} regenerated`);
      onOpenChange(false);
    } catch {
      // Shown in the dialog, with a way forward.
    }
  }

  const error = regenerate.error;
  const aiProblem =
    error instanceof ApiClientError &&
    (error.code === "ai_budget_reached" || error.code === "ai_unavailable");

  return (
    <DialogModal isOpen={isOpen} onOpenChange={close} isDismissable={!regenerate.isPending}>
      <Dialog>
        <DialogHeader
          title={`Regenerate post ${tile.sequence}`}
          description="Choose what to keep. Everything else is planned again to suit the grid."
        />
        <DialogBody className="flex flex-col gap-5">
          <CheckboxGroup
            label="Keep"
            orientation="vertical"
            value={[...kept]}
            onChange={(values) => setKeep(values as TileAttribute[])}
            isDisabled={regenerate.isPending}
            description={
              tile.lockedAttributes.length > 0 ? "Locked parts are always kept." : undefined
            }
          >
            {TILE_ATTRIBUTES.map((part) => (
              <Checkbox key={part} value={part} isDisabled={tile.lockedAttributes.includes(part)}>
                {TILE_ATTRIBUTE_LABELS[part]}
                {tile.lockedAttributes.includes(part) && " (locked)"}
              </Checkbox>
            ))}
          </CheckboxGroup>
          <TextField
            label="Note"
            value={note}
            onChange={setNote}
            maxLength={300}
            multiline
            rows={3}
            placeholder="For example: show the product in use, make the headline warmer"
            isDisabled={regenerate.isPending}
            optional
          />
          {nothingToChange && (
            <p className="text-sm text-ink-muted">Untick at least one part to change.</p>
          )}
          {dropsImage && (
            <p className="text-sm text-ink-muted">
              {tile.aiImageComplete
                ? tile.aiImageNeedsText
                  ? "The AI image is removed if the product or background changes."
                  : "The AI image is removed if the words, product or background change."
                : "The AI image is removed because the background changes."}{" "}
              You can make a new one afterwards.
            </p>
          )}
          {error && (
            <div role="alert" className="flex flex-col gap-3 rounded-md bg-danger-soft px-4 py-3">
              <p className="flex items-start gap-2 text-base text-ink">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                {error.message}
              </p>
              {aiProblem && !templates && (
                <div>
                  <Button size="sm" variant="secondary" onPress={() => void run(true)}>
                    Use a template instead
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            variant="secondary"
            onPress={() => close(false)}
            isDisabled={regenerate.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onPress={() => void run()}
            isPending={regenerate.isPending}
            isDisabled={nothingToChange}
          >
            <RefreshCw aria-hidden />
            Regenerate
          </Button>
        </DialogFooter>
      </Dialog>
    </DialogModal>
  );
}
