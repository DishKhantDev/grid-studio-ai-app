"use client";

import type { ReactNode } from "react";
import {
  Tooltip as AriaTooltip,
  TooltipTrigger,
  type TooltipTriggerComponentProps,
} from "react-aria-components";

/**
 * Short hint on hover and keyboard focus. Never put essential information only in a
 * tooltip: touch users cannot see it.
 */
export function Tooltip({
  content,
  children,
  delay = 500,
  ...props
}: Omit<TooltipTriggerComponentProps, "children"> & { content: ReactNode; children: ReactNode }) {
  return (
    <TooltipTrigger delay={delay} {...props}>
      {children}
      <AriaTooltip
        offset={6}
        className="max-w-64 rounded-md bg-ink px-2.5 py-1.5 text-sm text-ink-inverse shadow-overlay data-entering:animate-fade-in data-exiting:animate-fade-out"
      >
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
