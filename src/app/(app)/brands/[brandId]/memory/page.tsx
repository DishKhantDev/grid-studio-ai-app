import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandMemoryPage, BrandPageFallback } from "@/features/brands/components/brand-pages";

export const metadata: Metadata = { title: "Brand memory" };

export default function Page() {
  return (
    <Suspense fallback={<BrandPageFallback />}>
      <BrandMemoryPage />
    </Suspense>
  );
}
