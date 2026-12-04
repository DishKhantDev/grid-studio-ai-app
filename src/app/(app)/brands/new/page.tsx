import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { BrandForm } from "@/features/brands/components/brand-form";

export const metadata: Metadata = { title: "New brand" };

export default function NewBrandPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <ButtonLink href="/brands" variant="ghost" size="sm" className="mb-4 -ml-2">
        <ArrowLeft aria-hidden />
        Brands
      </ButtonLink>
      <PageHeader title="New brand" description="Takes a minute. Add more detail any time." />
      <BrandForm />
    </div>
  );
}
