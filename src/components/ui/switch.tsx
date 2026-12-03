"use client";

import type { ReactNode } from "react";
import { Switch as AriaSwitch, type SwitchProps as AriaSwitchProps } from "react-aria-components";

import { composeClassName } from "./utils";

export type SwitchProps = Omit<AriaSwitchProps, "children"> & { children: ReactNode };

export function Switch({ className, children, ...props }: SwitchProps) {
  return (
    <AriaSwitch
      {...props}
      className={composeClassName(
        className,
        "group flex cursor-default items-center gap-3 text-base text-ink data-disabled:opacity-50",
      )}
    >
      <span
        aria-hidden
        className="flex h-5 w-9 shrink-0 items-center rounded-full bg-line-strong px-0.5 transition-colors duration-150 group-data-focus-visible:focus-ring group-data-selected:bg-brand"
      >
        <span className="size-4 rounded-full bg-surface shadow-raised transition-transform duration-150 ease-standard group-data-selected:translate-x-4" />
      </span>
      {children}
    </AriaSwitch>
  );
}
