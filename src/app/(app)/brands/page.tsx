import { Archive, Plus } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { BrandList } from "@/features/brands/components/brand-list";

export const metadata: Metadata = { title: "Brands" };

export default function BrandsPage() {
  return (
    <>
      <PageHeader
        title="Brands"
        description="Each brand keeps its identity, assets and approved grids in one place."
        actions={
          <>
            <ButtonLink href="/brands/archived" variant="ghost">
              <Archive aria-hidden />
              Archived
            </ButtonLink>
            <ButtonLink href="/brands/new" variant="primary">
              <Plus aria-hidden />
              New brand
            </ButtonLink>
          </>
        }
      />
      <BrandList />
    </>
  );
}
