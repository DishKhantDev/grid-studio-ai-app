"use client";

import { History, RefreshCw, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useBrands } from "@/features/brands/api";

import { useApprovedGrids } from "../api";
import { ApprovedGridRows } from "./brand-memory";

const ALL = "all";

/** Approved grids for every brand, newest month first, with a brand filter (Phase 3). */
export function HistoryList() {
  const [brandId, setBrandId] = useState<string>(ALL);
  const brands = useBrands();
  const grids = useApprovedGrids(brandId === ALL ? undefined : brandId);
  const brandName = brands.data?.find((item) => item.id === brandId)?.name;

  return (
    <div className="flex flex-col gap-4">
      <Select
        label="Brand"
        className="max-w-xs"
        selectedKey={brandId}
        onSelectionChange={(key) => setBrandId(String(key ?? ALL))}
        isDisabled={brands.isPending}
      >
        <SelectItem id={ALL}>All brands</SelectItem>
        {(brands.data ?? []).map((item) => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </Select>

      {grids.isPending ? (
        <div
          role="status"
          aria-label="Loading approved grids"
          className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface"
        >
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2 px-4 py-3.5">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : grids.isError ? (
        <EmptyState
          tone="danger"
          icon={<TriangleAlert />}
          title="Approved grids couldn't load"
          description={grids.error.message}
          action={
            <Button onPress={() => grids.refetch()} isPending={grids.isRefetching}>
              <RefreshCw aria-hidden />
              Try again
            </Button>
          }
        />
      ) : grids.data.length === 0 ? (
        <EmptyState
          icon={<History />}
          title={brandName ? `No approved grids for ${brandName} yet` : "No approved grids yet"}
          description="When a grid is approved, it's saved here with its direction and version, and used as memory for the brand's next month."
        />
      ) : (
        <ApprovedGridRows items={grids.data} showBrand={brandId === ALL} />
      )}
    </div>
  );
}
