"use client";

import {
  ProgressBar as AriaProgressBar,
  type ProgressBarProps as AriaProgressBarProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { composeClassName } from "./utils";

type ProgressBarProps = AriaProgressBarProps & {
  /** Visible label. Pass `aria-label` instead when the label is shown elsewhere. */
  label?: string;
  tone?: "brand" | "danger";
};

/** Thin progress bar. Indeterminate when no value is given. */
export function ProgressBar({ label, tone = "brand", className, ...props }: ProgressBarProps) {
  return (
    <AriaProgressBar {...props} className={composeClassName(className, "flex flex-col gap-1")}>
      {({ percentage, isIndeterminate }) => (
        <>
          {label && <span className="text-sm text-ink-muted">{label}</span>}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-200",
                tone === "danger" ? "bg-danger" : "bg-brand",
                isIndeterminate && "w-1/3 animate-pulse",
              )}
              style={isIndeterminate ? undefined : { width: `${percentage}%` }}
            />
          </div>
        </>
      )}
    </AriaProgressBar>
  );
}
