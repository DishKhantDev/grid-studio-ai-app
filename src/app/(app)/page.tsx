import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { BrandList } from "@/features/brands/components/brand-list";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Plan each brand's feed as a whole before single posts are designed."
      />
      <section aria-labelledby="recent-brands" className="flex flex-col gap-4">
        <h2 id="recent-brands" className="text-lg font-semibold text-ink">
          Recent brands
        </h2>
        <BrandList limit={6} />
      </section>
    </>
  );
}
