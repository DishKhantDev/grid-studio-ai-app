"use client";

import { ImageOff, RefreshCw, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import type { BrandAssetItem } from "@/domain/assets";
import type { BrandDetail } from "@/domain/brands";
import { ASSET_KINDS, type AssetKind } from "@/domain/constants";

import { useAssets } from "../api";
import { AssetCard } from "./asset-card";
import { AssetDialog } from "./asset-dialog";
import { UploadPanel } from "./upload-panel";

type Filter = "all" | AssetKind;

const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  logo: "Logos",
  product: "Products",
  prior_post: "Prior posts",
  grid_screenshot: "Grid screenshots",
  reference: "References",
  guideline: "Guidelines",
  font: "Fonts",
};

const EMPTY_COPY: Record<Filter, string> = {
  all: "Start with the logo and product images. Prior posts and grid screenshots help the AI avoid repeats.",
  logo: "Upload the primary logo first. Add reversed or icon versions if the brand has them.",
  product: "Product images are placed on tiles exactly as uploaded. Transparent PNGs work best.",
  prior_post: "Recent posts show the AI what the feed looks like today.",
  grid_screenshot: "Screenshots of approved grids help keep the feed consistent.",
  reference: "Moodboard images and styles the brand likes.",
  guideline: "Brand guideline PDFs, for designers to refer to.",
  font: "Brand fonts. Choose one for headlines in Edit brand. Text on posts is drawn as images, so the fonts are never sent anywhere.",
};

/** Asset library for one brand: filter by type, upload, and open an asset to edit it. */
export function AssetLibrary({ brand }: { brand: BrandDetail }) {
  const { data, isPending, isError, error, refetch, isRefetching } = useAssets(brand.id);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const result = { all: data?.length ?? 0 } as Record<Filter, number>;
    for (const kind of ASSET_KINDS) result[kind] = data?.filter((a) => a.kind === kind).length ?? 0;
    return result;
  }, [data]);

  // Show kinds that have assets, plus the main ones so designers know where to start.
  const filters: Filter[] = [
    "all",
    ...ASSET_KINDS.filter((kind) => kind === "logo" || kind === "product" || counts[kind] > 0),
  ];
  const openAsset = data?.find((asset) => asset.id === openId) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <UploadPanel
        brandId={brand.id}
        defaultKind={brand.hasPrimaryLogo ? "product" : "logo"}
        disabled={brand.status === "archived"}
      />

      {isPending ? (
        <div role="status" aria-label="Loading assets" className={gridClass}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="aspect-[4/5]" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          tone="danger"
          icon={<TriangleAlert />}
          title="Assets couldn't load"
          description={error.message}
          action={
            <Button onPress={() => refetch()} isPending={isRefetching}>
              <RefreshCw aria-hidden />
              Try again
            </Button>
          }
        />
      ) : (
        <Tabs selectedKey={filter} onSelectionChange={(key) => setFilter(key as Filter)}>
          <TabList aria-label="Asset types">
            {filters.map((key) => (
              <Tab key={key} id={key}>
                {FILTER_LABELS[key]}
                <span className="ml-1.5 text-sm text-ink-subtle tabular-nums">{counts[key]}</span>
              </Tab>
            ))}
          </TabList>
          {filters.map((key) => (
            <TabPanel key={key} id={key}>
              <AssetGrid
                assets={key === "all" ? data : data.filter((asset) => asset.kind === key)}
                emptyText={EMPTY_COPY[key]}
                onOpen={setOpenId}
              />
            </TabPanel>
          ))}
        </Tabs>
      )}

      <AssetDialog brandId={brand.id} asset={openAsset} onClose={() => setOpenId(null)} />
    </div>
  );
}

const gridClass = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

function AssetGrid({
  assets,
  emptyText,
  onOpen,
}: {
  assets: BrandAssetItem[];
  emptyText: string;
  onOpen: (id: string) => void;
}) {
  if (assets.length === 0) {
    return <EmptyState icon={<ImageOff />} title="Nothing here yet" description={emptyText} />;
  }
  return (
    <ul className={gridClass}>
      {assets.map((asset) => (
        <li key={asset.id} className="flex">
          <AssetCard asset={asset} onOpen={() => onOpen(asset.id)} />
        </li>
      ))}
    </ul>
  );
}
