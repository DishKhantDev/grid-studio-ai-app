"use client";

import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import type { BrandAssetItem } from "@/domain/assets";
import {
  CONTENT_LANGUAGE_LABELS,
  LOGO_VARIANT_LABELS,
  POST_TYPE_LABELS,
  TILE_ATTRIBUTE_LABELS,
  TILE_ATTRIBUTES,
  type LogoPlacement,
  type TileAttribute,
} from "@/domain/constants";
import type { TileUpdateInput } from "@/domain/grid-editor";
import type { GridDirection, GridTile } from "@/domain/grids";
import { logoPositionLabel } from "@/features/brands/components/logo-position-picker";

import { useTileImage, useUpdateTile } from "../api";
import { FramePreview } from "./frame-preview";
import { RegenerateDialog } from "./regenerate-dialog";
import { TileEditForm } from "./tile-edit-form";
import type { TileLogos } from "./tile-mock";

type TileInspectorProps = {
  gridId: string;
  tile: GridTile;
  total: number;
  direction: GridDirection;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
  /** Why the post can't be changed (grid in review or approved), or null when it can. */
  readOnlyReason: string | null;
  aiImagesAvailable: boolean;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  /** Move the post one spot in the grid; null where it can't go further. */
  onMoveBack: (() => void) | null;
  onMoveForward: (() => void) | null;
  onClose: () => void;
};

/** One planned post: how it looks, what it says, and (in a draft) the tools to change it. */
export function TileInspector({
  gridId,
  tile,
  total,
  direction,
  assets,
  logos,
  placement,
  readOnlyReason,
  aiImagesAvailable,
  onPrevious,
  onNext,
  onMoveBack,
  onMoveForward,
  onClose,
}: TileInspectorProps) {
  const [editing, setEditing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const editable = readOnlyReason === null;
  const products = [...assets.values()].filter(
    (asset) =>
      asset.kind === "product" && (asset.status === "preferred" || asset.status === "active"),
  );

  return (
    <Card className="flex flex-col" aria-labelledby="tile-inspector-title" role="region">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <h2
          id="tile-inspector-title"
          tabIndex={-1}
          className="min-w-0 flex-1 truncate text-md font-semibold text-ink outline-none"
        >
          Post {tile.sequence} of {total}
        </h2>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Previous post"
          isDisabled={!onPrevious}
          onPress={() => onPrevious?.()}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Next post"
          isDisabled={!onNext}
          onPress={() => onNext?.()}
        >
          <ChevronRight aria-hidden />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Close post details"
          onPress={onClose}
        >
          <X aria-hidden />
        </Button>
      </div>

      <div className="flex flex-col gap-5 p-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="concept">Concept</Badge>
          {tile.aiImageUrl && <Badge tone="concept">AI image</Badge>}
          <Badge>{POST_TYPE_LABELS[tile.postType]}</Badge>
          {tile.isPinned && <Badge tone="brand">Pinned</Badge>}
          {tile.isLocked && <Badge tone="warning">Locked</Badge>}
          <Badge>{CONTENT_LANGUAGE_LABELS[tile.language]}</Badge>
        </div>

        <FramePreview tile={tile} assets={assets} logos={logos} placement={placement} />

        {editable && !editing && (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onPress={() => setEditing(true)} isDisabled={tile.isLocked}>
              <Pencil aria-hidden />
              Edit
            </Button>
            <Button size="sm" onPress={() => setRegenerating(true)} isDisabled={tile.isLocked}>
              <RefreshCw aria-hidden />
              Regenerate
            </Button>
            <div className="ml-auto flex gap-1">
              <Tooltip content="Move left in the grid">
                <Button
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label="Move post left in the grid"
                  isDisabled={!onMoveBack}
                  onPress={() => onMoveBack?.()}
                >
                  <ArrowLeft aria-hidden />
                </Button>
              </Tooltip>
              <Tooltip content="Move right in the grid">
                <Button
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label="Move post right in the grid"
                  isDisabled={!onMoveForward}
                  onPress={() => onMoveForward?.()}
                >
                  <ArrowRight aria-hidden />
                </Button>
              </Tooltip>
            </div>
            {tile.isLocked && (
              <p className="w-full text-sm text-ink-subtle">Unlock the post to edit it.</p>
            )}
          </div>
        )}

        {editing && editable ? (
          <TileEditForm
            gridId={gridId}
            tile={tile}
            direction={direction}
            products={products}
            logos={logos}
            placement={placement}
            onDone={() => setEditing(false)}
          />
        ) : (
          <TileDetails tile={tile} assets={assets} />
        )}

        {editable && !editing && (
          <>
            <TileLocks gridId={gridId} tile={tile} />
            <TileAiImage gridId={gridId} tile={tile} available={aiImagesAvailable} />
          </>
        )}

        <p className="text-sm text-ink-subtle">
          Post {tile.sequence} is published {ordinal(tile.sequence)} this month.
          {readOnlyReason && ` ${readOnlyReason}`}
        </p>
      </div>

      {regenerating && (
        <RegenerateDialog
          gridId={gridId}
          tile={tile}
          templates={tile.source === "mock"}
          isOpen
          onOpenChange={setRegenerating}
        />
      )}
    </Card>
  );
}

function TileDetails({ tile, assets }: { tile: GridTile; assets: Map<string, BrandAssetItem> }) {
  const brief = tile.visualBrief;
  const used = tile.assetIds
    .map((id) => assets.get(id))
    .filter((asset): asset is BrandAssetItem => !!asset);
  const tags = Object.values(tile.visualTags).filter(Boolean);
  const logo = tile.logoPlacement;

  return (
    <dl className="flex flex-col gap-3 text-base">
      <Detail term="Topic">{tile.topic}</Detail>
      <Detail term="Pillar">{tile.contentPillar}</Detail>
      <Detail term="Objective">{tile.objective}</Detail>
      <Detail term="Key message">{tile.keyMessage}</Detail>
      <Detail term="Headline">
        {brief?.headline && <span lang={tile.language}>{brief.headline}</span>}
      </Detail>
      <Detail term="Supporting text">
        {brief?.supportingText && <span lang={tile.language}>{brief.supportingText}</span>}
      </Detail>
      <Detail term="Visual">{brief?.summary}</Detail>
      <Detail term="Background">
        {brief?.backgroundHex && (
          <span className="flex flex-wrap items-center gap-2">
            <span
              className="size-4 shrink-0 rounded-xs border border-line"
              style={{ backgroundColor: brief.backgroundHex }}
              aria-hidden
            />
            <span className="font-mono text-sm">{brief.backgroundHex}</span>
            {brief.backgroundTreatment && (
              <span className="text-ink-muted">· {brief.backgroundTreatment}</span>
            )}
          </span>
        )}
      </Detail>
      <Detail term="Design notes">{brief?.designNotes}</Detail>
      <Detail term="Assets">
        {used.length > 0 && (
          <ul className="flex flex-col gap-1">
            {used.map((asset) => (
              <li key={asset.id} className="truncate">
                {asset.productName || asset.name}
              </li>
            ))}
          </ul>
        )}
      </Detail>
      <Detail term="Logo">
        {logo &&
          `${LOGO_VARIANT_LABELS[logo.variant]}, ${logoPositionLabel(logo.position).toLowerCase()}, ${logo.sizePercent}% wide`}
      </Detail>
      <Detail term="Tags">{tags.length > 0 && tags.join(", ")}</Detail>
    </dl>
  );
}

/** Lock the whole post, or parts of it, so edits and regeneration leave them alone (Q17). */
function TileLocks({ gridId, tile }: { gridId: string; tile: GridTile }) {
  const update = useUpdateTile(gridId);

  function save(values: TileUpdateInput, message: string) {
    update.mutate(
      { tileId: tile.id, values },
      {
        onSuccess: () => toast.success(message),
        onError: (error) => toast.error("Lock couldn't be changed", error.message),
      },
    );
  }

  return (
    <section aria-labelledby={`locks-${tile.id}`} className="flex flex-col gap-3">
      <h3 id={`locks-${tile.id}`} className="text-md font-semibold text-ink">
        Locks
      </h3>
      <Switch
        isSelected={tile.isLocked}
        isDisabled={update.isPending}
        onChange={(isLocked) => save({ isLocked }, isLocked ? "Post locked" : "Post unlocked")}
      >
        Lock this post
      </Switch>
      <CheckboxGroup
        label="Lock parts"
        value={tile.lockedAttributes}
        isDisabled={tile.isLocked || update.isPending}
        onChange={(values) =>
          save({ lockedAttributes: values as TileAttribute[] }, "Locks updated")
        }
        description="Locked parts stay as they are when you edit or regenerate the post."
      >
        {TILE_ATTRIBUTES.map((part) => (
          <Checkbox key={part} value={part}>
            {TILE_ATTRIBUTE_LABELS[part]}
          </Checkbox>
        ))}
      </CheckboxGroup>
    </section>
  );
}

/** What the AI picture holds for this post, so the note never mentions what isn't there. */
function imageNote(tile: GridTile): string {
  const brief = tile.visualBrief;
  const words = !tile.aiImageNeedsText && Boolean(brief?.headline || brief?.supportingText);
  const product = tile.assetIds.length > 0;
  const holds = [product && "your product", words && "the words"].filter(Boolean).join(" and ");
  const checks = [product && "the product label", words && "the spelling"]
    .filter(Boolean)
    .join(" and ");
  return [
    holds ? `The finished post, with ${holds} drawn into the scene.` : "The picture for this post.",
    tile.aiImageNeedsText
      ? "The app adds the words on top, with your logo."
      : "Your logo is placed on top.",
    checks ? `Check ${checks} before you use it.` : "",
    "About $0.08 each.",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * The post's AI picture: the finished post, with the product and headline drawn in. The logo
 * is never drawn: the brand's own file goes on top.
 */
function TileAiImage({
  gridId,
  tile,
  available,
}: {
  gridId: string;
  tile: GridTile;
  available: boolean;
}) {
  const image = useTileImage(gridId);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const blocked = tile.isLocked || tile.lockedAttributes.includes("background");
  const creating = image.isPending && !image.variables?.remove;
  const note = imageNote(tile);

  function run(remove = false) {
    image.mutate(
      { tileId: tile.id, remove },
      {
        onSuccess: () => {
          setConfirmRemove(false);
          toast.success(remove ? "AI image removed" : "AI image ready");
        },
        onError: (error) =>
          toast.error(
            remove ? "AI image couldn't be removed" : "AI image couldn't be made",
            error.message,
          ),
      },
    );
  }

  return (
    <section aria-labelledby={`ai-image-${tile.id}`} className="flex flex-col gap-3">
      <h3 id={`ai-image-${tile.id}`} className="text-md font-semibold text-ink">
        AI image
      </h3>
      {!available ? (
        <p className="text-sm text-ink-subtle">
          AI images need AI turned on for this brand, and an AI key in the app settings.
        </p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">{note}</p>
          {creating && (
            <p role="status" className="text-sm text-ink-muted">
              Making the image. This can take a few minutes.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onPress={() => run()}
              isPending={creating}
              isDisabled={blocked || image.isPending}
            >
              <ImagePlus aria-hidden />
              {tile.aiImageUrl ? "New AI image" : "Create AI image"}
            </Button>
            {tile.aiImageUrl && (
              <Button
                size="sm"
                variant="ghost"
                onPress={() => setConfirmRemove(true)}
                isDisabled={blocked || image.isPending}
              >
                <Trash2 aria-hidden />
                Remove
              </Button>
            )}
          </div>
          {blocked && (
            <p className="text-sm text-ink-subtle">
              Unlock the post and its background to change the AI image.
            </p>
          )}
        </>
      )}
      <ConfirmDialog
        isOpen={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove the AI image?"
        description="The post goes back to the layout on its background colour. Saved versions keep their images."
        confirmLabel="Remove image"
        destructive
        isPending={image.isPending}
        onConfirm={() => run(true)}
      />
    </section>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-ink-subtle">{term}</dt>
      <dd className="break-words text-ink">{children}</dd>
    </div>
  );
}

function ordinal(value: number): string {
  const rules = new Intl.PluralRules("en", { type: "ordinal" });
  const suffix = { one: "st", two: "nd", few: "rd", other: "th", zero: "th", many: "th" }[
    rules.select(value)
  ];
  return `${value}${suffix}`;
}
