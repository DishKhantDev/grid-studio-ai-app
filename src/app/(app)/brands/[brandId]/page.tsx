import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandOverviewPage, BrandPageFallback } from "@/features/brands/components/brand-pages";

export const metadata: Metadata = { title: "Brand" };

export default function Page() {
  return (
    <Suspense fallback={<BrandPageFallback />}>
      <BrandOverviewPage />
    </Suspense>
  );
}
