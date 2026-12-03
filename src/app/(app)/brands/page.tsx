import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { BrandList } from "@/features/brands/components/brand-list";

export const metadata: Metadata = { title: "Brands" };

export default function BrandsPage() {
  return (
    <>
      <PageHeader
        title="Brands"
        description="Each brand keeps its identity, assets and approved grids in one place."
      />
      <BrandList />
    </>
  );
}
