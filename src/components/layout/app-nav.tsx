"use client";

import { History, LayoutDashboard, Settings, SwatchBook, type LucideIcon } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/cn";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/brands", label: "Brands", icon: SwatchBook },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

type AppNavProps = { onNavigate?: () => void };

/**
 * The current path is only known at request time, so the links render first without an
 * active item and the highlight streams in (Cache Components).
 */
export function AppNav(props: AppNavProps) {
  return (
    <Suspense fallback={<NavLinks {...props} pathname={null} />}>
      <CurrentNavLinks {...props} />
    </Suspense>
  );
}

function CurrentNavLinks(props: AppNavProps) {
  return <NavLinks {...props} pathname={usePathname()} />;
}

function NavLinks({ onNavigate, pathname }: AppNavProps & { pathname: string | null }) {
  return (
    <nav aria-label="Main">
      <ul className="flex flex-col gap-0.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname !== null && isActive(pathname, href);
          return (
            <li key={href}>
              <NextLink
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-3 rounded-md px-3 text-base transition-colors",
                  "outline-none focus-visible:focus-ring",
                  active
                    ? "bg-brand-soft font-medium text-brand"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </NextLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
