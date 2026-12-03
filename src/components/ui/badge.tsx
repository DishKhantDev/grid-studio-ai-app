import type { ReactNode } from "react";
import type { VariantProps } from "tailwind-variants/config";

import { tv } from "@/lib/cn";

export const badgeStyles = tv({
  base: "inline-flex h-5.5 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap [&_svg]:size-3",
  variants: {
    tone: {
      neutral: "bg-surface-muted text-ink-muted",
      brand: "bg-brand-soft text-brand",
      success: "bg-success-soft text-success",
      warning: "bg-warning-soft text-warning",
      danger: "bg-danger-soft text-danger",
      info: "bg-info-soft text-info",
      /** AI-generated or concept work (never mistaken for final artwork). */
      concept: "bg-concept-soft text-concept",
    },
  },
  defaultVariants: { tone: "neutral" },
});

type BadgeProps = VariantProps<typeof badgeStyles> & { children: ReactNode; className?: string };

export function Badge({ tone, className, children }: BadgeProps) {
  return <span className={badgeStyles({ tone, className })}>{children}</span>;
}
