"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components";
import type { VariantProps } from "tailwind-variants/config";

import { tv } from "@/lib/cn";

import { Spinner } from "./spinner";
import { composeClassName, focusRing } from "./utils";

export const buttonStyles = tv({
  base: [
    "relative inline-flex shrink-0 cursor-default items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap select-none",
    "transition-colors duration-150 ease-standard",
    "aria-disabled:pointer-events-none aria-disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
    "[&_svg]:size-4 [&_svg]:shrink-0",
    focusRing,
  ],
  variants: {
    variant: {
      primary:
        "bg-brand text-ink-inverse hover:bg-brand-hover data-hovered:bg-brand-hover data-pressed:bg-brand-active",
      secondary:
        "border border-line-strong bg-surface text-ink hover:bg-surface-muted data-hovered:bg-surface-muted data-pressed:bg-surface-sunken",
      ghost:
        "text-ink-muted hover:bg-surface-muted hover:text-ink data-hovered:bg-surface-muted data-hovered:text-ink data-pressed:bg-surface-sunken",
      danger:
        "bg-danger text-ink-inverse hover:bg-danger-hover data-hovered:bg-danger-hover data-pressed:bg-danger-hover",
    },
    size: {
      sm: "h-8 px-3 text-sm",
      md: "h-9 px-4 text-base",
      lg: "h-11 px-5 text-md",
    },
    iconOnly: { true: "px-0" },
  },
  compoundVariants: [
    { size: "sm", iconOnly: true, class: "w-8" },
    { size: "md", iconOnly: true, class: "w-9" },
    { size: "lg", iconOnly: true, class: "w-11" },
  ],
  defaultVariants: { variant: "secondary", size: "md", iconOnly: false },
});

type ButtonStyleProps = VariantProps<typeof buttonStyles>;

export type ButtonProps = AriaButtonProps &
  ButtonStyleProps & {
    /** Icon-only buttons must have an accessible name. */
    "aria-label"?: string;
  };

/**
 * The one button for every action. `isPending` shows a spinner, keeps the width
 * stable and announces progress to screen readers.
 */
export function Button({ variant, size, iconOnly, className, children, ...props }: ButtonProps) {
  return (
    <AriaButton
      {...props}
      className={composeClassName(className, (state) =>
        buttonStyles({
          variant,
          size,
          iconOnly,
          className: state.isPending ? "text-transparent" : undefined,
        }),
      )}
    >
      {(renderProps) => (
        <>
          {typeof children === "function" ? children(renderProps) : children}
          {renderProps.isPending && (
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner
                className={
                  variant === "primary" || variant === "danger" ? "text-ink-inverse" : "text-ink"
                }
              />
            </span>
          )}
        </>
      )}
    </AriaButton>
  );
}

type ButtonLinkProps = ComponentProps<typeof NextLink> & ButtonStyleProps;

/** Navigation that looks like a button. Uses Next.js Link, so routes prefetch. */
export function ButtonLink({ variant, size, iconOnly, className, ...props }: ButtonLinkProps) {
  return (
    <NextLink
      {...props}
      className={buttonStyles({
        variant,
        size,
        iconOnly,
        className: ["cursor-pointer focus-visible:focus-ring", className],
      })}
    />
  );
}
