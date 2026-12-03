"use client";

import type { ReactNode } from "react";
import {
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps,
  type MenuProps,
  MenuTrigger,
  Popover,
  type PopoverProps,
  Separator,
  type MenuTriggerProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { composeClassName } from "./utils";

export { MenuTrigger };
export type { MenuTriggerProps };

export function Menu<T extends object>({
  className,
  placement = "bottom start",
  ...props
}: MenuProps<T> & { placement?: PopoverProps["placement"] }) {
  return (
    <Popover
      offset={6}
      placement={placement}
      className="min-w-48 rounded-lg border border-line bg-surface p-1 shadow-overlay data-entering:animate-pop-in data-exiting:animate-pop-out"
    >
      <AriaMenu
        {...props}
        className={cn("max-h-80 overflow-auto outline-none", className as string)}
      />
    </Popover>
  );
}

export function MenuItem({
  className,
  tone = "default",
  icon,
  children,
  ...props
}: MenuItemProps & { tone?: "default" | "danger"; icon?: ReactNode; children: ReactNode }) {
  const textValue = props.textValue ?? (typeof children === "string" ? children : undefined);
  return (
    <AriaMenuItem
      {...props}
      textValue={textValue}
      className={composeClassName(
        className,
        cn(
          "flex cursor-default items-center gap-2.5 rounded-sm px-2.5 py-2 text-base outline-none",
          "data-disabled:opacity-50 data-focused:bg-surface-muted [&_svg]:size-4 [&_svg]:shrink-0",
          tone === "danger" ? "text-danger" : "text-ink",
        ),
      )}
    >
      {icon}
      <span className="truncate">{children}</span>
    </AriaMenuItem>
  );
}

export function MenuSeparator() {
  return <Separator className="my-1 border-t border-line" />;
}
