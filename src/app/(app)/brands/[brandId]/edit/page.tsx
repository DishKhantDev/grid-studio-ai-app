import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandEditPage, BrandPageFallback } from "@/features/brands/components/brand-pages";

export const metadata: Metadata = { title: "Edit brand" };

export default function Page() {
  return (
    <Suspense fallback={<BrandPageFallback />}>
      <BrandEditPage />
    </Suspense>
  );
}
