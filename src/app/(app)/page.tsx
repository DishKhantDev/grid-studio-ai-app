import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { BrandList } from "@/features/brands/components/brand-list";
import { GridList } from "@/features/grids/components/grid-list";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Plan each brand's feed as a whole before single posts are designed."
        actions={
          <ButtonLink href="/grids/new" variant="primary">
            <Plus aria-hidden />
            New grid
          </ButtonLink>
        }
      />
      <div className="flex flex-col gap-10">
        <section aria-labelledby="recent-grids" className="flex flex-col gap-4">
          <h2 id="recent-grids" className="text-lg font-semibold text-ink">
            Recent grids
          </h2>
          <GridList limit={5} />
        </section>
        <section aria-labelledby="recent-brands" className="flex flex-col gap-4">
          <h2 id="recent-brands" className="text-lg font-semibold text-ink">
            Recent brands
          </h2>
          <BrandList limit={6} />
        </section>
      </div>
    </>
  );
}
