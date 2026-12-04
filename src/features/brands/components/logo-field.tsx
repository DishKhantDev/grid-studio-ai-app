"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { DropZone, FileTrigger, Text } from "react-aria-components";

import { Button } from "@/components/ui/button";
import { checkUpload } from "@/domain/uploads";
import { contentTypeOf } from "@/features/assets/api";
import { acceptedTypes } from "@/features/assets/components/upload-panel";
import { transparencyGrid } from "@/features/assets/components/asset-card";
import { cn } from "@/lib/cn";

type LogoFieldProps = {
  file: File | null;
  onChange: (file: File | null) => void;
  errorMessage?: string;
  onError: (message: string) => void;
};

/** The brand's main logo, picked before the brand exists and uploaded right after it's created. */
export function LogoField({ file, onChange, errorMessage, onError }: LogoFieldProps) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  function pick(files: File[]) {
    const next = files[0];
    if (!next) return;
    const check = checkUpload("logo", { type: contentTypeOf(next), size: next.size });
    if (!check.ok) {
      onError(check.reason);
      return;
    }
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-base font-medium text-ink" id="logo-label">
        Logo
      </span>
      <DropZone
        aria-labelledby="logo-label"
        getDropOperation={(types) =>
          acceptedTypes("logo").some((type) => types.has(type)) ? "copy" : "cancel"
        }
        onDrop={async (event) => {
          const files = await Promise.all(
            event.items
              .filter((item) => item.kind === "file")
              .map((item) => (item as { getFile: () => Promise<File> }).getFile()),
          );
          pick(files);
        }}
        className={cn(
          "relative flex size-36 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed text-center transition-colors",
          errorMessage ? "border-danger" : "border-line-strong",
          "data-drop-target:border-brand data-drop-target:bg-brand-soft data-focus-visible:focus-ring",
          preview && cn("border-solid", transparencyGrid),
        )}
      >
        {preview ? (
          <>
            {/* A local preview of the chosen file; next/image can't optimise object URLs. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" className="max-h-full max-w-full object-contain p-4" />
            <Text slot="label" className="sr-only">
              {file?.name}
            </Text>
          </>
        ) : (
          <>
            <ImagePlus className="size-5 text-ink-subtle" aria-hidden />
            <Text slot="label" className="px-3 text-sm text-ink-muted">
              Drop the logo here
            </Text>
          </>
        )}
      </DropZone>
      <div className="flex items-center gap-1">
        <FileTrigger
          acceptedFileTypes={acceptedTypes("logo")}
          onSelect={(list) => pick(list ? Array.from(list) : [])}
        >
          <Button size="sm" variant="ghost" className="-ml-2">
            {file ? "Change" : "Choose file"}
          </Button>
        </FileTrigger>
        {file && (
          <Button size="sm" variant="ghost" onPress={() => onChange(null)}>
            <X aria-hidden />
            Remove
          </Button>
        )}
      </div>
      {errorMessage ? (
        <p role="alert" className="max-w-36 text-sm text-danger">
          {errorMessage}
        </p>
      ) : (
        <p className="max-w-36 text-sm text-ink-subtle">Transparent PNG or SVG works best.</p>
      )}
    </div>
  );
}
