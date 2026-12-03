"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  Group,
  Input,
  NumberField as AriaNumberField,
  type NumberFieldProps as AriaNumberFieldProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { Description, FieldError, fieldStyles, Label } from "./field";
import { composeClassName, focusRing } from "./utils";

export type NumberFieldProps = AriaNumberFieldProps & {
  label: string;
  description?: ReactNode;
  errorMessage?: string;
};

const stepButton = cn(
  "flex h-full w-9 items-center justify-center text-ink-muted transition-colors",
  "data-hovered:bg-surface-muted data-hovered:text-ink data-pressed:bg-surface-sunken",
  "data-disabled:cursor-not-allowed data-disabled:opacity-40",
  focusRing,
);

/** Whole-number input with large step buttons, used for post counts. */
export function NumberField({
  label,
  description,
  errorMessage,
  className,
  ...props
}: NumberFieldProps) {
  return (
    <AriaNumberField {...props} className={composeClassName(className, fieldStyles)}>
      <Label>{label}</Label>
      <Group
        className={cn(
          "flex h-9 w-fit overflow-hidden rounded-md border border-line-strong bg-surface",
          "data-focus-within:border-focus data-focus-within:ring-2 data-focus-within:ring-focus/25",
          "data-invalid:border-danger",
        )}
      >
        <AriaButton slot="decrement" className={cn(stepButton, "border-r border-line")}>
          <Minus className="size-4" aria-hidden />
        </AriaButton>
        <Input className="w-14 bg-transparent text-center text-base text-ink tabular-nums outline-none" />
        <AriaButton slot="increment" className={cn(stepButton, "border-l border-line")}>
          <Plus className="size-4" aria-hidden />
        </AriaButton>
      </Group>
      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
    </AriaNumberField>
  );
}
