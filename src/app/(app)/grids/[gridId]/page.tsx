import type { Metadata } from "next";
import { Suspense } from "react";

import { GridPage, GridPageFallback } from "@/features/grids/components/grid-page";

export const metadata: Metadata = { title: "Grid" };

export default function Page() {
  return (
    <Suspense fallback={<GridPageFallback />}>
      <GridPage />
    </Suspense>
  );
}
