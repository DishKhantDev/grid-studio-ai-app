"use client";

import type { ReactNode } from "react";
import {
  Radio as AriaRadio,
  RadioGroup as AriaRadioGroup,
  type RadioGroupProps as AriaRadioGroupProps,
  type RadioProps as AriaRadioProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { Description, FieldError, fieldStyles, Label } from "./field";
import { composeClassName } from "./utils";

export type RadioGroupProps = Omit<AriaRadioGroupProps, "children"> & {
  label: string;
  description?: ReactNode;
  errorMessage?: string;
  children: ReactNode;
};

/** A labelled set of single-choice options. Arrow keys move between them. */
export function RadioGroup({
  label,
  description,
  errorMessage,
  orientation = "vertical",
  className,
  children,
  ...props
}: RadioGroupProps) {
  return (
    <AriaRadioGroup
      {...props}
      orientation={orientation}
      className={composeClassName(className, fieldStyles)}
    >
      <Label>{label}</Label>
      <div
        className={cn(
          "flex gap-x-5 gap-y-3",
          orientation === "horizontal" ? "flex-wrap" : "flex-col",
        )}
      >
        {children}
      </div>
      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
    </AriaRadioGroup>
  );
}

export type RadioProps = Omit<AriaRadioProps, "children"> & {
  children: ReactNode;
  /** A second line under the option. */
  hint?: ReactNode;
};

export function Radio({ className, children, hint, ...props }: RadioProps) {
  return (
    <AriaRadio
      {...props}
      className={composeClassName(
        className,
        "group flex cursor-default items-start gap-2.5 text-base text-ink data-disabled:opacity-50",
      )}
    >
      {({ isSelected }) => (
        <>
          <span
            className={cn(
              "mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border transition-colors",
              isSelected
                ? "border-brand bg-brand"
                : "border-line-strong bg-surface group-data-hovered:border-ink-subtle",
              "group-data-focus-visible:focus-ring group-data-invalid:border-danger",
            )}
            aria-hidden
          >
            {isSelected && <span className="size-1.5 rounded-full bg-ink-inverse" />}
          </span>
          <span className="flex flex-col gap-0.5">
            {children}
            {hint && <span className="text-sm text-ink-subtle">{hint}</span>}
          </span>
        </>
      )}
    </AriaRadio>
  );
}
