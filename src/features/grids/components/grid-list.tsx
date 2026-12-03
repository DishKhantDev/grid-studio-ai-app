"use client";

import { ChevronRight, LayoutGrid, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import NextLink from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMonth, type GridListItem } from "@/domain/grids";

import { useGrids } from "../api";

function stage(grid: GridListItem): { label: string; tone: "neutral" | "brand" | "success" } {
  if (grid.status === "approved") return { label: "Approved", tone: "success" };
  if (grid.hasSelection) return { label: "Direction chosen", tone: "brand" };
  return { label: "Planning", tone: "neutral" };
}

type GridListProps = {
  brandId?: string;
  limit?: number;
  /** Where "New grid" should start: with this brand already chosen. */
  newGridHref?: string;
};

/** Recent grids as a list of rows, newest first. */
export function GridList({ brandId, limit, newGridHref = "/grids/new" }: GridListProps) {
  const { data, isPending, isError, error, refetch, isRefetching } = useGrids({ brandId, limit });

  if (isPending) {
    return (
      <div
        role="status"
        aria-label="Loading grids"
        className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface"
      >
        {Array.from({ length: Math.min(limit ?? 3, 3) }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 px-4 py-3.5">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        tone="danger"
        icon={<TriangleAlert />}
        title="Grids couldn't load"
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
    return (
      <EmptyState
        icon={<LayoutGrid />}
        title="No grids yet"
        description="Plan a month of posts as one grid, then compare directions before designing single posts."
        action={
          <ButtonLink href={newGridHref} variant="primary">
            <Plus aria-hidden />
            New grid
          </ButtonLink>
        }
      />
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {data.map((grid) => {
        const { label, tone } = stage(grid);
        return (
          <li key={grid.id}>
            <NextLink
              href={`/grids/${grid.id}`}
              className="group flex items-center gap-4 px-4 py-3.5 outline-none hover:bg-surface-muted focus-visible:focus-ring focus-visible:-outline-offset-2"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-base font-medium text-ink">{grid.title}</span>
                <span className="truncate text-sm text-ink-muted">
                  {brandId ? "" : `${grid.brandName} · `}
                  {formatMonth(grid.periodStart.slice(0, 7))} · {grid.postCount}{" "}
                  {grid.postCount === 1 ? "post" : "posts"}
                </span>
              </div>
              <Badge tone={tone}>{label}</Badge>
              <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
            </NextLink>
          </li>
        );
      })}
    </ul>
  );
}
