"use client";

import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import {
  Checkbox as AriaCheckbox,
  type CheckboxProps as AriaCheckboxProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { composeClassName } from "./utils";

export type CheckboxProps = Omit<AriaCheckboxProps, "children"> & { children?: ReactNode };

export function Checkbox({ className, children, ...props }: CheckboxProps) {
  return (
    <AriaCheckbox
      {...props}
      className={composeClassName(
        className,
        "group flex cursor-default items-center gap-2.5 text-base text-ink data-disabled:opacity-50",
      )}
    >
      {({ isSelected, isIndeterminate }) => (
        <>
          <span
            className={cn(
              "flex size-4.5 shrink-0 items-center justify-center rounded-xs border transition-colors",
              isSelected || isIndeterminate
                ? "border-brand bg-brand text-ink-inverse"
                : "border-line-strong bg-surface group-data-hovered:border-ink-subtle",
              "group-data-focus-visible:focus-ring group-data-invalid:border-danger",
            )}
            aria-hidden
          >
            {isIndeterminate ? (
              <Minus className="size-3.5" strokeWidth={3} />
            ) : isSelected ? (
              <Check className="size-3.5" strokeWidth={3} />
            ) : null}
          </span>
          {children}
        </>
      )}
    </AriaCheckbox>
  );
}
