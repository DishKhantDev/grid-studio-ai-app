"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { NumberField } from "@/components/ui/number-field";
import { Select, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import type { BrandAssetItem } from "@/domain/assets";
import {
  LOGO_VARIANT_LABELS,
  LOGO_VARIANTS,
  type LogoPlacement,
  type LogoVariant,
  type TileAttribute,
} from "@/domain/constants";
import { FIELD_ATTRIBUTE, type TileUpdateInput } from "@/domain/grid-editor";
import type { GridDirection, GridTile } from "@/domain/grids";
import { LogoPositionPicker } from "@/features/brands/components/logo-position-picker";
import { ApiClientError } from "@/lib/api/client";

import { useUpdateTile } from "../api";
import type { TileLogos } from "./tile-mock";

const NO_PRODUCT = "none";

type Values = {
  topic: string;
  headline: string;
  supportingText: string;
  keyMessage: string;
  objective: string;
  backgroundHex: string;
  backgroundTreatment: string;
  composition: string;
  designNotes: string;
  product: string;
  ownLogo: boolean;
  logo: LogoPlacement;
};

function valuesOf(tile: GridTile, placement: LogoPlacement): Values {
  const brief = tile.visualBrief;
  return {
    topic: tile.topic ?? "",
    headline: brief?.headline ?? "",
    supportingText: brief?.supportingText ?? "",
    keyMessage: tile.keyMessage ?? "",
    objective: tile.objective ?? "",
    backgroundHex: brief?.backgroundHex ?? "",
    backgroundTreatment: brief?.backgroundTreatment ?? "",
    composition: tile.visualTags.composition ?? "",
    designNotes: brief?.designNotes ?? "",
    product: tile.assetIds[0] ?? NO_PRODUCT,
    ownLogo: tile.logoPlacement !== null,
    logo: tile.logoPlacement ?? placement,
  };
}

const TEXT_FIELDS = [
  "topic",
  "headline",
  "supportingText",
  "keyMessage",
  "objective",
  "backgroundTreatment",
  "composition",
  "designNotes",
] as const;

/** Only what changed, so locked parts that weren't touched never block a save. */
function changes(tile: GridTile, before: Values, after: Values): TileUpdateInput {
  const update: TileUpdateInput = {};
  for (const field of TEXT_FIELDS) {
    if (after[field].trim() !== before[field].trim()) update[field] = after[field];
  }
  if (after.backgroundHex !== before.backgroundHex && after.backgroundHex) {
    update.backgroundHex = after.backgroundHex;
  }
  if (after.product !== before.product) {
    // The first product image is replaced; any others stay after it.
    const others = tile.assetIds.slice(1).filter((id) => id !== after.product);
    update.assetIds = after.product === NO_PRODUCT ? others : [after.product, ...others];
  }
  const logo = after.ownLogo ? after.logo : null;
  if (JSON.stringify(logo) !== JSON.stringify(before.ownLogo ? before.logo : null)) {
    update.logoPlacement = logo;
  }
  return update;
}

type TileEditFormProps = {
  gridId: string;
  tile: GridTile;
  direction: GridDirection;
  products: BrandAssetItem[];
  logos: TileLogos;
  placement: LogoPlacement;
  onDone: () => void;
};

/** Edit one post by hand. Locked parts show but can't be changed until unlocked. */
export function TileEditForm({
  gridId,
  tile,
  direction,
  products,
  logos,
  placement,
  onDone,
}: TileEditFormProps) {
  const update = useUpdateTile(gridId);
  const [initial] = useState(() => valuesOf(tile, placement));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const locked = (part: TileAttribute) => tile.lockedAttributes.includes(part);
  // A finished AI image shows the product and, unless the app writes them, the words.
  const pictured = (field: keyof typeof FIELD_ATTRIBUTE) =>
    tile.aiImageComplete &&
    (field === "assetIds" ||
      (!tile.aiImageNeedsText && (field === "headline" || field === "supportingText")));
  const lockedNote = (field: keyof typeof FIELD_ATTRIBUTE) => {
    const part = FIELD_ATTRIBUTE[field];
    if (part && locked(part)) return "Locked. Unlock it under Locks to change it.";
    return pictured(field) && locked("background")
      ? "The AI image shows this. Unlock the background to change it."
      : undefined;
  };
  const isLocked = (field: keyof typeof FIELD_ATTRIBUTE) => !!lockedNote(field);
  const redrawNote = "Changing this removes the AI image.";

  const colours = direction.palette.map((item) => ({
    hex: item.hex,
    label: `${item.hex} · ${item.role}`,
  }));
  if (values.backgroundHex && !colours.some((item) => item.hex === values.backgroundHex)) {
    colours.unshift({ hex: values.backgroundHex, label: `${values.backgroundHex} · Current` });
  }
  const variants = LOGO_VARIANTS.filter((variant) => logos[variant]);
  const productOptions = products.some((product) => product.id === values.product)
    ? products
    : [
        ...products,
        // An image that is no longer usable stays listed so the current choice shows.
        ...(values.product !== NO_PRODUCT
          ? [{ id: values.product, name: "Current image (no longer in use)" } as BrandAssetItem]
          : []),
      ];

  async function submit(event: FormEvent) {
    event.preventDefault();
    const patch = changes(tile, initial, values);
    if (Object.keys(patch).length === 0) {
      onDone();
      return;
    }
    try {
      await update.mutateAsync({ tileId: tile.id, values: patch });
      setErrors({});
      toast.success("Post saved");
      onDone();
    } catch (error) {
      if (error instanceof ApiClientError && error.fields) {
        setErrors(
          Object.fromEntries(
            Object.entries(error.fields).map(([key, messages]) => [key, messages[0] ?? ""]),
          ),
        );
      }
      toast.error("Post couldn't be saved", error instanceof Error ? error.message : undefined);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5" noValidate>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-md font-semibold text-ink">Content</legend>
        <TextField
          label="Topic"
          value={values.topic}
          onChange={(value) => set("topic", value)}
          maxLength={120}
          isDisabled={isLocked("topic")}
          description={lockedNote("topic")}
          errorMessage={errors.topic}
          isInvalid={!!errors.topic}
          optional
        />
        <TextField
          label="Headline"
          value={values.headline}
          onChange={(value) => set("headline", value)}
          maxLength={60}
          lang={tile.language}
          isDisabled={isLocked("headline")}
          description={
            lockedNote("headline") ??
            (pictured("headline") ? redrawNote : "Text on the post, in the post's language.")
          }
          errorMessage={errors.headline}
          isInvalid={!!errors.headline}
          optional
        />
        <TextField
          label="Supporting text"
          value={values.supportingText}
          onChange={(value) => set("supportingText", value)}
          maxLength={120}
          lang={tile.language}
          isDisabled={isLocked("supportingText")}
          description={
            lockedNote("supportingText") ?? (pictured("supportingText") ? redrawNote : undefined)
          }
          optional
        />
        <TextField
          label="Key message"
          value={values.keyMessage}
          onChange={(value) => set("keyMessage", value)}
          maxLength={200}
          isDisabled={isLocked("keyMessage")}
          description={lockedNote("keyMessage")}
          optional
        />
        <TextField
          label="Objective"
          value={values.objective}
          onChange={(value) => set("objective", value)}
          maxLength={200}
          isDisabled={isLocked("objective")}
          description={lockedNote("objective")}
          optional
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-md font-semibold text-ink">Look</legend>
        <Select
          label="Product image"
          selectedKey={values.product}
          onSelectionChange={(key) => set("product", String(key))}
          items={[
            { id: NO_PRODUCT, name: "No product image" } as BrandAssetItem,
            ...productOptions,
          ]}
          isDisabled={isLocked("assetIds")}
          description={
            lockedNote("assetIds") ??
            (tile.aiImageComplete ? redrawNote : "Placed on the post exactly as uploaded.")
          }
        >
          {(item) => (
            <SelectItem id={item.id} textValue={item.productName || item.name}>
              {item.productName || item.name}
            </SelectItem>
          )}
        </Select>
        <Select
          label="Background colour"
          selectedKey={values.backgroundHex || null}
          onSelectionChange={(key) => set("backgroundHex", String(key))}
          items={colours.map((colour) => ({ id: colour.hex, ...colour }))}
          isDisabled={isLocked("backgroundHex")}
          description={lockedNote("backgroundHex") ?? "From the idea's palette."}
        >
          {(item) => (
            <SelectItem id={item.id} textValue={item.label}>
              <span className="flex items-center gap-2">
                <span
                  className="size-4 shrink-0 rounded-xs border border-line"
                  style={{ backgroundColor: item.hex }}
                  aria-hidden
                />
                {item.label}
              </span>
            </SelectItem>
          )}
        </Select>
        <TextField
          label="Background treatment"
          value={values.backgroundTreatment}
          onChange={(value) => set("backgroundTreatment", value)}
          maxLength={200}
          isDisabled={isLocked("backgroundTreatment")}
          description={lockedNote("backgroundTreatment")}
          optional
        />
        <TextField
          label="Composition"
          value={values.composition}
          onChange={(value) => set("composition", value)}
          maxLength={40}
          isDisabled={isLocked("composition")}
          description={lockedNote("composition") ?? "For example: centred, split, close-up."}
          optional
        />
        <TextField
          label="Design notes"
          value={values.designNotes}
          onChange={(value) => set("designNotes", value)}
          maxLength={300}
          multiline
          rows={3}
          optional
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-md font-semibold text-ink">Logo</legend>
        <Switch isSelected={values.ownLogo} onChange={(value) => set("ownLogo", value)}>
          Change the logo on this post
        </Switch>
        {values.ownLogo ? (
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            <LogoPositionPicker
              value={values.logo.position}
              onChange={(position) => set("logo", { ...values.logo, position })}
            />
            <div className="flex flex-col gap-4">
              <NumberField
                label="Size (% of post width)"
                minValue={5}
                maxValue={40}
                value={values.logo.sizePercent}
                onChange={(sizePercent) =>
                  set("logo", {
                    ...values.logo,
                    sizePercent: Number.isNaN(sizePercent) ? 5 : sizePercent,
                  })
                }
              />
              <Select
                label="Logo version"
                selectedKey={values.logo.variant}
                onSelectionChange={(key) =>
                  set("logo", { ...values.logo, variant: key as LogoVariant })
                }
                className="w-52"
              >
                {(variants.length > 0 ? variants : LOGO_VARIANTS).map((variant) => (
                  <SelectItem key={variant} id={variant}>
                    {LOGO_VARIANT_LABELS[variant]}
                  </SelectItem>
                ))}
              </Select>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-subtle">Uses the brand&rsquo;s logo settings.</p>
        )}
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onPress={onDone} isDisabled={update.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isPending={update.isPending}>
          Save post
        </Button>
      </div>
    </form>
  );
}
