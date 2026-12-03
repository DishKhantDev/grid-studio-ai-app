"use client";

import {
  Tab as AriaTab,
  TabList as AriaTabList,
  type TabListProps,
  TabPanel as AriaTabPanel,
  type TabPanelProps,
  type TabProps,
  Tabs as AriaTabs,
  type TabsProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { composeClassName, focusRing } from "./utils";

export function Tabs({ className, ...props }: TabsProps) {
  return <AriaTabs {...props} className={composeClassName(className, "flex flex-col")} />;
}

export function TabList<T extends object>({ className, ...props }: TabListProps<T>) {
  return (
    <AriaTabList
      {...props}
      className={composeClassName(
        className,
        "flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-line)]",
      )}
    />
  );
}

export function Tab({ className, ...props }: TabProps) {
  return (
    <AriaTab
      {...props}
      className={composeClassName(
        className,
        cn(
          "relative cursor-default border-b-2 border-transparent px-3 py-2.5 text-base whitespace-nowrap text-ink-muted transition-colors",
          "data-hovered:text-ink data-selected:border-brand data-selected:font-medium data-selected:text-ink",
          "data-disabled:opacity-50",
          focusRing,
        ),
      )}
    />
  );
}

export function TabPanel({ className, ...props }: TabPanelProps) {
  return <AriaTabPanel {...props} className={composeClassName(className, cn("pt-6", focusRing))} />;
}
