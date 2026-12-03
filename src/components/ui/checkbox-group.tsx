"use client";

import type { ReactNode } from "react";
import {
  CheckboxGroup as AriaCheckboxGroup,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { Description, FieldError, fieldStyles, Label } from "./field";
import { composeClassName } from "./utils";

export type CheckboxGroupProps = Omit<AriaCheckboxGroupProps, "children"> & {
  label: string;
  description?: ReactNode;
  errorMessage?: string;
  orientation?: "horizontal" | "vertical";
  children: ReactNode;
};

/** A labelled set of checkboxes. Pair with `Checkbox` items that have a `value`. */
export function CheckboxGroup({
  label,
  description,
  errorMessage,
  orientation = "horizontal",
  className,
  children,
  ...props
}: CheckboxGroupProps) {
  return (
    <AriaCheckboxGroup {...props} className={composeClassName(className, fieldStyles)}>
      <Label>{label}</Label>
      <div
        className={cn(
          "flex gap-x-5 gap-y-2.5",
          orientation === "horizontal" ? "flex-wrap" : "flex-col",
        )}
      >
        {children}
      </div>
      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
    </AriaCheckboxGroup>
  );
}
