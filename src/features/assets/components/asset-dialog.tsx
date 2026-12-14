"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Form } from "react-aria-components";

import { Button } from "@/components/ui/button";
import {
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
} from "@/components/ui/dialog";
import { Select, SelectItem } from "@/components/ui/select";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { formatBytes, type BrandAssetItem } from "@/domain/assets";
import {
  ASSET_KIND_LABELS,
  ASSET_STATUS_LABELS,
  ASSET_STATUSES,
  LOGO_VARIANT_LABELS,
  LOGO_VARIANTS,
  type AssetStatus,
  type LogoVariant,
} from "@/domain/constants";
import { useIsAdmin } from "@/features/account/api";

import { useDeleteAsset, useUpdateAsset } from "../api";
import { AssetPreview } from "./asset-card";

const STATUS_HELP: Record<AssetStatus, string> = {
  preferred: "Used first when planning tiles.",
  active: "Available for tiles.",
  outdated: "Kept for history; not used in new plans.",
  do_not_use: "Never used in new plans.",
};

type AssetDialogProps = {
  brandId: string;
  asset: BrandAssetItem | null;
  onClose: () => void;
};

/** View an asset at full size and edit its name, status and product details. */
export function AssetDialog({ brandId, asset, onClose }: AssetDialogProps) {
  return (
    <DialogModal size="lg" isOpen={asset !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog aria-label={asset?.name ?? "Asset"}>
        {asset && (
          <AssetDialogContent key={asset.id} brandId={brandId} asset={asset} onClose={onClose} />
        )}
      </Dialog>
    </DialogModal>
  );
}

function AssetDialogContent({
  brandId,
  asset,
  onClose,
}: {
  brandId: string;
  asset: BrandAssetItem;
  onClose: () => void;
}) {
  const isAdmin = useIsAdmin();
  const update = useUpdateAsset(brandId);
  const remove = useDeleteAsset(brandId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [values, setValues] = useState({
    name: asset.name,
    status: asset.status,
    logoVariant: asset.logoVariant,
    productName: asset.productName ?? "",
    productCategory: asset.productCategory ?? "",
    productVariant: asset.productVariant ?? "",
    notes: asset.notes ?? "",
    tags: asset.tags.join(", "),
  });
  const [nameError, setNameError] = useState<string>();

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError("Enter a name.");
      return;
    }
    try {
      await update.mutateAsync({
        assetId: asset.id,
        update: {
          name: values.name,
          status: values.status,
          logoVariant: asset.kind === "logo" ? values.logoVariant : undefined,
          productName: values.productName,
          productCategory: values.productCategory,
          productVariant: values.productVariant,
          notes: values.notes,
          tags: values.tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
        },
      });
      toast.success("Asset saved");
      onClose();
    } catch (error) {
      toast.error("Asset couldn't be saved", error instanceof Error ? error.message : undefined);
    }
  }

  async function onDelete() {
    try {
      await remove.mutateAsync(asset.id);
      setConfirmDelete(false);
      toast.success("Asset deleted");
      onClose();
    } catch (error) {
      toast.error("Asset couldn't be deleted", error instanceof Error ? error.message : undefined);
    }
  }

  const meta = [
    ASSET_KIND_LABELS[asset.kind],
    asset.width && asset.height ? `${asset.width}×${asset.height} px` : null,
    formatBytes(asset.sizeBytes),
    asset.fileName,
  ].filter(Boolean);

  return (
    <>
      <DialogHeader title={asset.name} description={meta.join(" · ")} />
      <Form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="grid gap-6 pb-4 md:grid-cols-[minmax(0,15rem)_1fr]">
          <div className="flex flex-col gap-3">
            <AssetPreview
              asset={asset}
              className="aspect-square w-full rounded-md border border-line p-3"
            />
            <a
              href={asset.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-fit items-center gap-1.5 rounded-xs text-sm text-brand outline-none hover:underline focus-visible:focus-ring"
            >
              Open original
              <ExternalLink className="size-3.5" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <p className="text-sm text-ink-subtle">
              Originals are never changed. AI images redraw products, so check them before use.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <TextField
              label="Name"
              value={values.name}
              onChange={(value) => {
                set("name", value);
                setNameError(undefined);
              }}
              isInvalid={Boolean(nameError)}
              errorMessage={nameError}
              maxLength={120}
              isRequired
            />
            <Select
              label="Status"
              selectedKey={values.status}
              onSelectionChange={(key) => set("status", key as AssetStatus)}
              description={STATUS_HELP[values.status]}
            >
              {ASSET_STATUSES.map((status) => (
                <SelectItem key={status} id={status}>
                  {ASSET_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </Select>
            {asset.kind === "logo" && (
              <Select
                label="Logo version"
                selectedKey={values.logoVariant ?? undefined}
                onSelectionChange={(key) => set("logoVariant", key as LogoVariant)}
              >
                {LOGO_VARIANTS.map((variant) => (
                  <SelectItem key={variant} id={variant}>
                    {LOGO_VARIANT_LABELS[variant]}
                  </SelectItem>
                ))}
              </Select>
            )}
            {asset.kind === "product" && (
              <>
                <TextField
                  label="Product name"
                  optional
                  value={values.productName}
                  onChange={(value) => set("productName", value)}
                  maxLength={120}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="Category"
                    optional
                    value={values.productCategory}
                    onChange={(value) => set("productCategory", value)}
                    maxLength={80}
                  />
                  <TextField
                    label="Variant"
                    optional
                    placeholder="500 g jar"
                    value={values.productVariant}
                    onChange={(value) => set("productVariant", value)}
                    maxLength={80}
                  />
                </div>
              </>
            )}
            <TextField
              label="Tags"
              optional
              description="Separate with commas, for example: festive, flat lay."
              value={values.tags}
              onChange={(value) => set("tags", value)}
            />
            <TextField
              label="Notes"
              optional
              multiline
              rows={3}
              value={values.notes}
              onChange={(value) => set("notes", value)}
              maxLength={600}
            />
          </div>
        </DialogBody>
        <DialogFooter>
          {isAdmin && (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onPress={() => setConfirmDelete(true)}
            >
              <Trash2 aria-hidden />
              Delete
            </Button>
          )}
          <Button slot="close" variant="ghost">
            Cancel
          </Button>
          <Button type="submit" variant="primary" isPending={update.isPending}>
            Save
          </Button>
        </DialogFooter>
      </Form>
      <ConfirmDialog
        isOpen={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${asset.name}?`}
        description="The file is removed from storage. Grids that used it will show a missing asset. This can't be undone. To keep it for history, set its status to Outdated instead."
        confirmLabel="Delete asset"
        destructive
        onConfirm={onDelete}
        isPending={remove.isPending}
      />
    </>
  );
}
