"use client";

import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  ListBox,
  ListBoxItem,
  type ListBoxItemProps,
  Popover,
  Select as AriaSelect,
  type SelectProps as AriaSelectProps,
  SelectValue,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { Description, FieldError, fieldStyles, Label, OptionalHint } from "./field";
import { composeClassName, focusRing } from "./utils";

export type SelectProps<T extends object> = Omit<AriaSelectProps<T>, "children"> & {
  label: string;
  description?: ReactNode;
  errorMessage?: string;
  optional?: boolean;
  items?: Iterable<T>;
  children: ReactNode | ((item: T) => ReactNode);
};

export function Select<T extends object>({
  label,
  description,
  errorMessage,
  optional,
  items,
  children,
  className,
  placeholder = "Select…",
  ...props
}: SelectProps<T>) {
  return (
    <AriaSelect
      {...props}
      placeholder={placeholder}
      className={composeClassName(className, fieldStyles)}
    >
      <Label>
        {label}
        {optional && <OptionalHint />}
      </Label>
      <AriaButton
        className={cn(
          "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-line-strong bg-surface px-3 text-left text-base text-ink",
          "transition-colors data-hovered:border-ink-subtle data-pressed:bg-surface-muted",
          "group-data-invalid:border-danger data-disabled:cursor-not-allowed data-disabled:opacity-50",
          focusRing,
        )}
      >
        <SelectValue className="truncate data-placeholder:text-ink-subtle" />
        <ChevronDown className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      </AriaButton>
      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
      <Popover
        offset={6}
        className={cn(
          "w-(--trigger-width) min-w-48 overflow-auto rounded-lg border border-line bg-surface p-1 shadow-overlay",
          "data-entering:animate-pop-in data-exiting:animate-pop-out",
        )}
      >
        <ListBox items={items} className="max-h-72 outline-none">
          {children}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: ListBoxItemProps & { children: ReactNode }) {
  const textValue = props.textValue ?? (typeof children === "string" ? children : undefined);
  return (
    <ListBoxItem
      {...props}
      textValue={textValue}
      className={composeClassName(
        className,
        cn(
          "flex cursor-default items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-base text-ink outline-none",
          "data-disabled:opacity-50 data-focused:bg-surface-muted data-selected:font-medium",
        ),
      )}
    >
      {({ isSelected }) => (
        <>
          <span className="truncate">{children}</span>
          {isSelected && <Check className="size-4 shrink-0 text-brand" aria-hidden />}
        </>
      )}
    </ListBoxItem>
  );
}
