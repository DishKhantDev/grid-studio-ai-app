"use client";

import { Label, Radio, RadioGroup } from "react-aria-components";

import { LOGO_POSITIONS, type LogoPosition } from "@/domain/constants";
import { cn } from "@/lib/cn";

const POSITION_LABELS: Record<LogoPosition, string> = {
  "top-left": "Top left",
  "top-center": "Top centre",
  "top-right": "Top right",
  "middle-left": "Middle left",
  center: "Centre",
  "middle-right": "Middle right",
  "bottom-left": "Bottom left",
  "bottom-center": "Bottom centre",
  "bottom-right": "Bottom right",
};

export function logoPositionLabel(position: LogoPosition): string {
  return POSITION_LABELS[position];
}

type LogoPositionPickerProps = {
  value: LogoPosition;
  onChange: (position: LogoPosition) => void;
};

/** Nine spots on a post, picked on a small 3:4 frame. Arrow keys move between spots. */
export function LogoPositionPicker({ value, onChange }: LogoPositionPickerProps) {
  return (
    <RadioGroup
      value={value}
      onChange={(next) => onChange(next as LogoPosition)}
      orientation="horizontal"
      className="flex flex-col gap-1.5"
    >
      <Label className="w-fit text-sm font-medium text-ink">Position</Label>
      <div className="grid aspect-3/4 w-28 grid-cols-3 grid-rows-3 gap-1 rounded-md border border-line-strong bg-surface-muted p-1.5">
        {LOGO_POSITIONS.map((position) => (
          <Radio
            key={position}
            value={position}
            aria-label={POSITION_LABELS[position]}
            className={cn(
              "flex cursor-default items-center justify-center rounded-xs transition-colors",
              "data-hovered:bg-line",
              "data-focus-visible:focus-ring",
            )}
          >
            {({ isSelected }) => (
              <span
                className={cn(
                  "rounded-xs transition-all",
                  isSelected ? "h-2.5 w-5 bg-brand" : "size-1.5 rounded-full bg-ink-subtle/50",
                )}
              />
            )}
          </Radio>
        ))}
      </div>
      <span className="text-sm text-ink-subtle">{POSITION_LABELS[value]}</span>
    </RadioGroup>
  );
}
