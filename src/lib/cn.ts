import { cnMerge, createTV, type CnOptions } from "tailwind-variants/config";

/** Teaches the class merger about our custom theme names so conflicts resolve correctly. */
const twMergeConfig = {
  extend: {
    theme: {
      shadow: ["raised", "overlay"],
    },
  },
};

/** Variant recipes for design-system components. */
export const tv = createTV({ twMergeConfig });

/** Joins class names; later classes win over earlier conflicting ones. */
export function cn(...classes: CnOptions): string {
  return cnMerge(...classes)({ twMergeConfig }) ?? "";
}
