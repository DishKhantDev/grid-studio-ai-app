import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NewGridForm } from "@/features/grids/components/new-grid-form";

export const metadata: Metadata = { title: "New grid" };

type Props = { searchParams: Promise<{ brand?: string | string[] }> };

async function NewGrid({ searchParams }: Props) {
  const { brand } = await searchParams;
  const brandId = typeof brand === "string" && brand ? brand : undefined;
  return (
    <>
      <ButtonLink
        href={brandId ? `/brands/${brandId}` : "/"}
        variant="ghost"
        size="sm"
        className="mb-4 -ml-2"
      >
        <ArrowLeft aria-hidden />
        {brandId ? "Brand" : "Dashboard"}
      </ButtonLink>
      <PageHeader
        title="New grid"
        description="Tell the AI what the grid is for. You'll pick from three ideas next."
      />
      <NewGridForm initialBrandId={brandId} />
    </>
  );
}

function NewGridFallback() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-6 w-96 max-w-full" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

export default function NewGridPage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<NewGridFallback />}>
        <NewGrid {...props} />
      </Suspense>
    </div>
  );
}
