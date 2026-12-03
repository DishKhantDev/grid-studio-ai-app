"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select, SelectItem } from "@/components/ui/select";
import { TextField } from "@/components/ui/text-field";
import { Tooltip } from "@/components/ui/tooltip";
import { COLOR_ROLE_LABELS, COLOR_ROLES, type ColorRole } from "@/domain/constants";
import { cn } from "@/lib/cn";

export type ColorRow = { key: string; role: ColorRole; name: string; hex: string };

const HEX = /^#?[0-9a-fA-F]{6}$/;

// Row keys only need to be unique within the form. A counter (not a random id) keeps
// prerendering deterministic; keys never reach the HTML, so server and client can differ.
let nextRowKey = 0;

export function newColorRow(role: ColorRole = "accent"): ColorRow {
  return { key: `color-${nextRowKey++}`, role, name: "", hex: "" };
}

type ColorRowsProps = {
  rows: ColorRow[];
  onChange: (rows: ColorRow[]) => void;
  /** Shown under the list, for example "Add a primary colour." */
  errorMessage?: string;
};

/** Exact brand colours as rows; designers add as many as they need (Q19). */
export function ColorRows({ rows, onChange, errorMessage }: ColorRowsProps) {
  const update = (key: string, patch: Partial<ColorRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  return (
    <div className="flex flex-col gap-3">
      {rows.length === 0 && (
        <p className="text-base text-ink-muted">No colours yet. Add primary and secondary first.</p>
      )}
      <ul className="flex flex-col gap-3" aria-label="Brand colours">
        {rows.map((row, index) => {
          const valid = HEX.test(row.hex.trim());
          const hex = valid ? `#${row.hex.trim().replace("#", "")}` : undefined;
          return (
            <li
              key={row.key}
              className="grid grid-cols-[2.25rem_1fr_auto] items-end gap-3 sm:grid-cols-[2.25rem_10rem_1fr_9rem_auto]"
            >
              <span
                aria-hidden
                className={cn(
                  "mb-0.5 size-8 rounded-md border border-line-strong",
                  !hex &&
                    "bg-[repeating-linear-gradient(45deg,var(--color-surface-muted)_0_4px,var(--color-surface)_4px_8px)]",
                )}
                style={hex ? { backgroundColor: hex } : undefined}
              />
              <Select
                label="Role"
                selectedKey={row.role}
                onSelectionChange={(key) => update(row.key, { role: key as ColorRole })}
                className="col-start-2 sm:col-start-auto"
              >
                {COLOR_ROLES.map((role) => (
                  <SelectItem key={role} id={role}>
                    {COLOR_ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </Select>
              <TextField
                label="Name"
                optional
                value={row.name}
                onChange={(name) => update(row.key, { name })}
                placeholder="Turmeric"
                maxLength={40}
                className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto"
              />
              <TextField
                label="Hex"
                value={row.hex}
                onChange={(value) => update(row.key, { hex: value })}
                placeholder="#1E4A38"
                isInvalid={row.hex.trim() !== "" && !valid}
                errorMessage="Use 6 digits, like #1E4A38."
                autoComplete="off"
                spellCheck="false"
                className="col-start-2 sm:col-start-auto"
              />
              <Tooltip content="Remove">
                <Button
                  variant="ghost"
                  iconOnly
                  aria-label={`Remove colour ${index + 1}`}
                  onPress={() => onChange(rows.filter((r) => r.key !== row.key))}
                  className="mb-0.5"
                >
                  <Trash2 aria-hidden />
                </Button>
              </Tooltip>
            </li>
          );
        })}
      </ul>
      {errorMessage && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage}
        </p>
      )}
      <div>
        <Button size="sm" onPress={() => onChange([...rows, newColorRow()])}>
          <Plus aria-hidden />
          Add colour
        </Button>
      </div>
    </div>
  );
}
