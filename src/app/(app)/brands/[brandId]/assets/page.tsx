import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandAssetsPage, BrandPageFallback } from "@/features/brands/components/brand-pages";

export const metadata: Metadata = { title: "Brand assets" };

export default function Page() {
  return (
    <Suspense fallback={<BrandPageFallback />}>
      <BrandAssetsPage />
    </Suspense>
  );
}
