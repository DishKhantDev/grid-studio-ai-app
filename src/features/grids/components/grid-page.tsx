"use client";

import { useParams } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";

import { GridWorkspace } from "./grid-workspace";

/** Reads the grid id on the client so the shell renders at once and data streams in. */
export function GridPage() {
  const { gridId } = useParams<{ gridId: string }>();
  return <GridWorkspace gridId={gridId} />;
}

export function GridPageFallback() {
  return (
    <div role="status" aria-label="Loading grid" className="flex flex-col gap-6">
      <Skeleton className="h-7 w-24" />
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-80" />
    </div>
  );
}
