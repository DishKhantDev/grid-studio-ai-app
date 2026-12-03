import { composeRenderProps } from "react-aria-components";

import { cn } from "@/lib/cn";

/** Keyboard focus ring shared by every interactive component. */
export const focusRing = "outline-none data-focus-visible:focus-ring";

/** Merges a consumer's className (string or render function) with component classes. */
export function composeClassName<T>(
  className: string | ((state: T) => string) | undefined,
  base: string | ((state: T) => string),
): string | ((state: T & { defaultClassName: string | undefined }) => string) {
  return composeRenderProps(className, (consumer, state) =>
    cn(typeof base === "function" ? base(state) : base, consumer),
  );
}
