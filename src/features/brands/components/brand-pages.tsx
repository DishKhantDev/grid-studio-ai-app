"use client";

import { ArrowLeft, SearchX, TriangleAlert } from "lucide-react";
import { useParams } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiClientError } from "@/lib/api/client";

import { AssetLibrary } from "@/features/assets/components/asset-library";
import { BrandMemory } from "@/features/memory/components/brand-memory";

import { useBrand } from "../api";
import { BrandForm } from "./brand-form";
import { BrandOverview } from "./brand-overview";
import { BrandWorkspace } from "./brand-workspace";

/*
 * Brand pages read the id from the URL on the client, so the page shell renders at once
 * and the data streams in through TanStack Query.
 */

/** Shown while the URL (and so the brand id) becomes available. */
export function BrandPageFallback() {
  return (
    <div role="status" aria-label="Loading brand" className="flex flex-col gap-6">
      <Skeleton className="h-7 w-20" />
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-64" />
    </div>
  );
}

function useBrandId(): string {
  const { brandId } = useParams<{ brandId: string }>();
  return brandId;
}

export function BrandOverviewPage() {
  const brandId = useBrandId();
  return (
    <BrandWorkspace brandId={brandId}>{(brand) => <BrandOverview brand={brand} />}</BrandWorkspace>
  );
}

export function BrandAssetsPage() {
  const brandId = useBrandId();
  return (
    <BrandWorkspace brandId={brandId}>{(brand) => <AssetLibrary brand={brand} />}</BrandWorkspace>
  );
}

export function BrandMemoryPage() {
  const brandId = useBrandId();
  return (
    <BrandWorkspace brandId={brandId}>{(brand) => <BrandMemory brand={brand} />}</BrandWorkspace>
  );
}

export function BrandEditPage() {
  const brandId = useBrandId();
  const { data: brand, isPending, isError, error, refetch } = useBrand(brandId);

  return (
    <div className="mx-auto max-w-3xl">
      <ButtonLink href={`/brands/${brandId}`} variant="ghost" size="sm" className="mb-4 -ml-2">
        <ArrowLeft aria-hidden />
        {brand?.name ?? "Brand"}
      </ButtonLink>
      <PageHeader
        title="Edit brand"
        description="Changes apply to new plans. Approved grids keep what they used."
      />
      {isPending ? (
        <div role="status" aria-label="Loading brand" className="flex flex-col gap-6">
          <Skeleton className="h-48" />
          <Skeleton className="h-40" />
        </div>
      ) : isError ? (
        error instanceof ApiClientError && error.status === 404 ? (
          <EmptyState
            icon={<SearchX />}
            title="Brand not found"
            description="It may have been deleted."
            action={<ButtonLink href="/brands">Go to brands</ButtonLink>}
          />
        ) : (
          <EmptyState
            tone="danger"
            icon={<TriangleAlert />}
            title="This brand couldn't load"
            description={error.message}
            action={<Button onPress={() => refetch()}>Try again</Button>}
          />
        )
      ) : (
        <BrandForm brand={brand} />
      )}
    </div>
  );
}
