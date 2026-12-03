"use client";

import { Archive, Plus, RefreshCw, SwatchBook, TriangleAlert } from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

import { useBrands } from "../api";
import { BrandCard } from "./brand-card";

const gridClass = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3";

type BrandListProps = {
  limit?: number;
  className?: string;
  status?: "active" | "archived";
};

export function BrandList({ limit, className, status = "active" }: BrandListProps) {
  const { data, isPending, isError, error, refetch, isRefetching } = useBrands(status);

  if (isPending) {
    return (
      <div className={cn(gridClass, className)} role="status" aria-label="Loading brands">
        {Array.from({ length: limit ?? 3 }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-lg border border-line bg-surface">
            <Skeleton className="h-14 rounded-none" />
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="mt-3 h-3.5 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        className={className}
        tone="danger"
        icon={<TriangleAlert />}
        title="Brands couldn't load"
        description={error.message}
        action={
          <Button onPress={() => refetch()} isPending={isRefetching}>
            <RefreshCw aria-hidden />
            Try again
          </Button>
        }
      />
    );
  }

  if (data.length === 0) {
    return status === "archived" ? (
      <EmptyState
        className={className}
        icon={<Archive />}
        title="No archived brands"
        description="Brands you archive are kept here with all their assets and grids."
      />
    ) : (
      <EmptyState
        className={className}
        icon={<SwatchBook />}
        title="No brands yet"
        description="Set up a brand once. Its colours, assets and approved grids are reused every month."
        action={
          <ButtonLink href="/brands/new" variant="primary">
            <Plus aria-hidden />
            New brand
          </ButtonLink>
        }
      />
    );
  }

  const visible = limit ? data.slice(0, limit) : data;
  return (
    <ul className={cn(gridClass, className)} aria-label="Brands">
      {visible.map((brand) => (
        <li key={brand.id} className="flex">
          <div className="flex flex-1 flex-col [&>*]:flex-1">
            <BrandCard brand={brand} />
          </div>
        </li>
      ))}
    </ul>
  );
}
