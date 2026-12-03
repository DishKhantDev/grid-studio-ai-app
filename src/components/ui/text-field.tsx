"use client";

import type { ReactNode } from "react";
import {
  Input,
  TextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
  type ValidationResult,
} from "react-aria-components";

import { Description, FieldError, fieldStyles, inputStyles, Label, OptionalHint } from "./field";
import { composeClassName } from "./utils";

export type TextFieldProps = AriaTextFieldProps & {
  label: string;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  placeholder?: string;
  /** Shows "(optional)" after the label. Leave off for required fields. */
  optional?: boolean;
  multiline?: boolean;
  rows?: number;
};

export function TextField({
  label,
  description,
  errorMessage,
  placeholder,
  optional,
  multiline = false,
  rows,
  className,
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField {...props} className={composeClassName(className, fieldStyles)}>
      <Label>
        {label}
        {optional && <OptionalHint />}
      </Label>
      {multiline ? (
        <TextArea
          rows={rows}
          placeholder={placeholder}
          className={inputStyles({ multiline: true })}
        />
      ) : (
        <Input placeholder={placeholder} className={inputStyles()} />
      )}
      {description && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
    </AriaTextField>
  );
}
