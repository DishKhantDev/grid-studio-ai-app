"use client";

import { TextField } from "@/components/ui/text-field";
import type { ColorRole } from "@/domain/constants";

import { newColorRow, type ColorRow } from "./color-rows";

const HEX = /^#?[0-9a-fA-F]{6}$/;
const ROLES = [
  { role: "primary", label: "Primary colour", example: "#1E4A38" },
  { role: "secondary", label: "Secondary colour", example: "#C9A227" },
] as const satisfies { role: ColorRole; label: string; example: string }[];

/**
 * The two colours every brand needs, with a picker beside each hex field. Edits the first
 * primary and secondary rows of the full colour list, so both views stay in step.
 */
export function QuickColors({
  rows,
  onChange,
  errorMessage,
}: {
  rows: ColorRow[];
  onChange: (rows: ColorRow[]) => void;
  errorMessage?: string;
}) {
  function setHex(role: ColorRole, hex: string) {
    const existing = rows.find((row) => row.role === role);
    if (existing) {
      onChange(rows.map((row) => (row.key === existing.key ? { ...row, hex } : row)));
    } else {
      onChange([...rows, { ...newColorRow(role), hex }]);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-4 sm:grid-cols-2">
        {ROLES.map(({ role, label, example }) => {
          const hex = rows.find((row) => row.role === role)?.hex ?? "";
          const valid = HEX.test(hex.trim());
          const swatch = valid ? `#${hex.trim().replace("#", "")}` : "#ffffff";
          return (
            <div key={role} className="flex items-end gap-2">
              <label className="relative mb-0.5 size-9 shrink-0 cursor-pointer overflow-hidden rounded-md border border-line-strong focus-within:focus-ring">
                <span className="sr-only">Pick the {label.toLowerCase()}</span>
                <span
                  aria-hidden
                  className="absolute inset-0"
                  style={{ backgroundColor: valid ? swatch : undefined }}
                />
                <input
                  type="color"
                  value={swatch.toLowerCase()}
                  onChange={(event) => setHex(role, event.target.value.toUpperCase())}
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
              </label>
              <TextField
                label={label}
                value={hex}
                onChange={(value) => setHex(role, value)}
                placeholder={example}
                isInvalid={hex.trim() !== "" && !valid}
                errorMessage="Use 6 digits, like #1E4A38."
                autoComplete="off"
                spellCheck="false"
                className="flex-1"
              />
            </div>
          );
        })}
      </div>
      {errorMessage && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
