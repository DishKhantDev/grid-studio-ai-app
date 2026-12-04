"use client";

import type { ReactNode } from "react";
import { Label, Radio, RadioGroup } from "react-aria-components";

import { cn } from "@/lib/cn";

type Option = { value: string; label: ReactNode };

/** A row of joined options with one picked, for short choices such as a size. */
export function Segmented({
  label,
  value,
  onChange,
  options,
  isDisabled,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  isDisabled?: boolean;
  className?: string;
}) {
  return (
    <RadioGroup
      value={value}
      onChange={onChange}
      orientation="horizontal"
      isDisabled={isDisabled}
      className={cn("flex flex-col gap-1.5", className)}
    >
      <Label className="text-base font-medium text-ink">{label}</Label>
      <div className="inline-flex w-fit rounded-md border border-line bg-surface-muted p-0.5">
        {options.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            className={cn(
              "cursor-default rounded-sm px-3 py-1.5 text-base text-ink-muted transition-colors outline-none",
              "data-hovered:text-ink data-selected:bg-surface data-selected:font-medium data-selected:text-ink data-selected:shadow-raised",
              "data-disabled:opacity-50 data-focus-visible:focus-ring",
            )}
          >
            {option.label}
          </Radio>
        ))}
      </div>
    </RadioGroup>
  );
}
