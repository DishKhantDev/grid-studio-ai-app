"use client";

import {
  FieldError as AriaFieldError,
  type FieldErrorProps,
  Label as AriaLabel,
  type LabelProps,
  Text,
  type TextProps,
} from "react-aria-components";

import { cn, tv } from "@/lib/cn";

export function Label({ className, ...props }: LabelProps) {
  return (
    <AriaLabel
      {...props}
      className={cn("w-fit text-sm font-medium text-ink select-none", className)}
    />
  );
}

/** Marks a field as optional in its label, keeping required fields uncluttered. */
export function OptionalHint() {
  return <span className="ml-1 font-normal text-ink-subtle">(optional)</span>;
}

export function Description({ className, ...props }: TextProps) {
  return (
    <Text {...props} slot="description" className={cn("text-sm text-ink-subtle", className)} />
  );
}

export function FieldError({ className, ...props }: FieldErrorProps) {
  return (
    <AriaFieldError
      {...props}
      className={cn("text-sm text-danger", typeof className === "string" ? className : undefined)}
    />
  );
}

/** Shared look for text inputs, selects and number fields. */
export const inputStyles = tv({
  base: [
    "w-full min-w-0 rounded-md border border-line-strong bg-surface px-3 text-base text-ink",
    "transition-colors duration-150 placeholder:text-ink-subtle",
    "outline-none data-focused:border-focus data-focused:ring-2 data-focused:ring-focus/25",
    "focus:border-focus focus:ring-2 focus:ring-focus/25",
    "data-invalid:border-danger data-invalid:ring-danger/20",
    "data-disabled:cursor-not-allowed data-disabled:bg-surface-muted data-disabled:text-ink-subtle",
  ],
  variants: {
    multiline: { true: "min-h-24 resize-y py-2", false: "h-9" },
  },
  defaultVariants: { multiline: false },
});

export const fieldStyles = "flex flex-col gap-1.5";
