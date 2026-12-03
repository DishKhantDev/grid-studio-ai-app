"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

type SectionNavItem = { href: string; label: string; exact?: boolean };

/** Tabs that are links, for sections that have their own URL. */
export function SectionNav({ items, label }: { items: SectionNavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-line)]"
    >
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <NextLink
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative border-b-2 px-3 py-2.5 text-base whitespace-nowrap transition-colors",
              "rounded-t-sm outline-none focus-visible:focus-ring",
              active
                ? "border-brand font-medium text-ink"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            {item.label}
          </NextLink>
        );
      })}
    </nav>
  );
}
