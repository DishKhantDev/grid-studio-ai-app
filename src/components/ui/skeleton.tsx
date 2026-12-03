import { cn } from "@/lib/cn";

/** Loading placeholder. Shape it like the content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("animate-pulse rounded-md bg-surface-sunken", className)} />
  );
}
