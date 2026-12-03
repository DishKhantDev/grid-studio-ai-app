import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { BrandList } from "@/features/brands/components/brand-list";

export const metadata: Metadata = { title: "Archived brands" };

export default function ArchivedBrandsPage() {
  return (
    <>
      <ButtonLink href="/brands" variant="ghost" size="sm" className="mb-4 -ml-2">
        <ArrowLeft aria-hidden />
        Brands
      </ButtonLink>
      <PageHeader
        title="Archived brands"
        description="Hidden from lists and new grids. Open a brand to restore it."
      />
      <BrandList status="archived" />
    </>
  );
}
