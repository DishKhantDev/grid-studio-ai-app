import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  tone?: "neutral" | "danger";
};

/** Shown when a list is empty or something failed: says what happened and what to do next. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  tone = "neutral",
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong px-6 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <div
          className={cn(
            "flex size-10 items-center justify-center rounded-full [&_svg]:size-5",
            tone === "danger" ? "bg-danger-soft text-danger" : "bg-surface-muted text-ink-muted",
          )}
          aria-hidden
        >
          {icon}
        </div>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="text-md font-semibold text-ink">{title}</h2>
        {description && <p className="text-base text-ink-muted">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
