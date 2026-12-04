"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  Disclosure as AriaDisclosure,
  DisclosurePanel,
  Heading,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { focusRing } from "./utils";

/** A card whose body opens and closes, for optional detail that shouldn't slow people down. */
export function Disclosure({
  title,
  description,
  defaultExpanded,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  defaultExpanded?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <AriaDisclosure
      defaultExpanded={defaultExpanded}
      className={cn("group rounded-lg border border-line bg-surface", className)}
    >
      <Heading className="m-0">
        <AriaButton
          slot="trigger"
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-5 py-4 text-left transition-colors data-hovered:bg-surface-muted",
            focusRing,
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-md font-semibold text-ink">{title}</span>
            {description && <span className="text-base text-ink-muted">{description}</span>}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-ink-subtle transition-transform group-data-expanded:rotate-180"
          />
        </AriaButton>
      </Heading>
      <DisclosurePanel>
        <div className="flex flex-col gap-5 border-t border-line px-5 py-5">{children}</div>
      </DisclosurePanel>
    </AriaDisclosure>
  );
}
