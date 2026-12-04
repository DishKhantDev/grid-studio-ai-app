"use client";

import { ArrowLeft, LayoutGrid, RefreshCw, SearchX, Sparkles, TriangleAlert } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import type { BrandAssetItem } from "@/domain/assets";
import type { BrandDetail } from "@/domain/brands";
import { DEFAULT_LOGO_PLACEMENT } from "@/domain/constants";
import { formatMonth, type GridDetail, type GridDirection } from "@/domain/grids";
import { headlineFontAsset, pickLogos } from "@/domain/tile-layout";
import { useAssets } from "@/features/assets/api";
import { useBrand } from "@/features/brands/api";
import { ApiClientError } from "@/lib/api/client";

import { useGenerateDirections, useGeneratePlans, useGrid, useSelectDirection } from "../api";
import { BrandFontProvider, useLoadBrandFont } from "../brand-font";
import { BrandAnalysisCard } from "./brand-analysis-card";
import { DirectionCard } from "./direction-card";
import { GridEditor } from "./grid-editor";
import { GridPreview } from "./grid-preview";
import { GridSteps } from "./grid-steps";
import type { TileLogos } from "./tile-mock";

export function GridWorkspace({ gridId }: { gridId: string }) {
  const grid = useGrid(gridId);
  const brandId = grid.data?.brandId ?? "";
  const brand = useBrand(brandId);
  const assets = useAssets(brandId);

  if (grid.isPending || (grid.data && (brand.isPending || assets.isPending))) {
    return (
      <div role="status" aria-label="Loading grid" className="flex flex-col gap-6">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-6 w-96 max-w-full" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  const error = grid.error ?? brand.error ?? assets.error;
  if (error || !grid.data || !brand.data || !assets.data) {
    const missing = error instanceof ApiClientError && error.status === 404;
    return (
      <EmptyState
        tone={missing ? "neutral" : "danger"}
        icon={missing ? <SearchX /> : <TriangleAlert />}
        title={missing ? "Grid not found" : "This grid couldn't load"}
        description={missing ? "It may have been deleted with its brand." : error?.message}
        action={
          missing ? (
            <ButtonLink href="/">Go to dashboard</ButtonLink>
          ) : (
            <Button
              onPress={() => Promise.all([grid.refetch(), brand.refetch(), assets.refetch()])}
            >
              Try again
            </Button>
          )
        }
      />
    );
  }

  return (
    <WithBrandFont brand={brand.data} assets={assets.data}>
      <GridWorkspaceContent grid={grid.data} brand={brand.data} assets={assets.data} />
    </WithBrandFont>
  );
}

/** Loads the brand's headline font, so every post mock on the page draws headlines in it. */
function WithBrandFont({
  brand,
  assets,
  children,
}: {
  brand: BrandDetail;
  assets: BrandAssetItem[];
  children: ReactNode;
}) {
  const asset = headlineFontAsset(assets, brand.headlineFont?.id ?? null);
  const font = useLoadBrandFont(
    asset && brand.headlineFont ? { ...asset, weight: brand.headlineFont.weight } : null,
  );
  return <BrandFontProvider family={font}>{children}</BrandFontProvider>;
}

/** The preferred (or else any usable) logo for each version the brand has uploaded. */
function useLogos(assets: BrandAssetItem[]): TileLogos {
  return useMemo(() => pickLogos(assets), [assets]);
}

function GridWorkspaceContent({
  grid,
  brand,
  assets,
}: {
  grid: GridDetail;
  brand: BrandDetail;
  assets: BrandAssetItem[];
}) {
  const assetMap = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);
  const logos = useLogos(assets);
  const placement = brand.logoPlacement ?? DEFAULT_LOGO_PLACEMENT;
  const [comparing, setComparing] = useState(false);

  const selected =
    grid.directions.find((direction) => direction.id === grid.selectedDirectionId) ?? null;
  const step = grid.directions.length === 0 ? 3 : selected && !comparing ? 4 : 3;
  const postCount = grid.contentPlan.items.length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <ButtonLink href={`/brands/${brand.id}`} variant="ghost" size="sm" className="-ml-2 w-fit">
          <ArrowLeft aria-hidden />
          {brand.name}
        </ButtonLink>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl text-balance text-ink">{grid.title}</h1>
          <p className="text-md text-ink-muted">
            {brand.name} · {formatMonth(grid.periodStart.slice(0, 7))} · {postCount}{" "}
            {postCount === 1 ? "post" : "posts"}
            {grid.campaignName && ` · ${grid.campaignName}`}
          </p>
        </div>
        <GridSteps current={step} />
      </div>

      {grid.directions.length === 0 ? (
        <StartDirections grid={grid} />
      ) : selected && !comparing ? (
        <GridEditor
          grid={grid}
          direction={selected}
          assets={assetMap}
          logos={logos}
          placement={placement}
          brandName={brand.name}
          onCompare={() => setComparing(true)}
        />
      ) : (
        <CompareDirections
          grid={grid}
          assets={assetMap}
          logos={logos}
          placement={placement}
          onChosen={() => setComparing(false)}
        />
      )}
    </div>
  );
}

// ── Step 4: directions ──────────────────────────────────────────────────────────

/** Error from a generation request, with a way forward for AI-specific failures. */
function GenerationError({
  error,
  onRetry,
  onUseTemplates,
}: {
  error: Error;
  onRetry: () => void;
  onUseTemplates: () => void;
}) {
  const aiProblem =
    error instanceof ApiClientError &&
    (error.code === "ai_budget_reached" || error.code === "ai_unavailable");
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-md bg-danger-soft px-4 py-3">
      <p className="flex items-start gap-2 text-base text-ink">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
        {error.message}
      </p>
      <div className="flex flex-wrap gap-2">
        {!(error instanceof ApiClientError && error.code === "ai_budget_reached") && (
          <Button size="sm" onPress={onRetry}>
            <RefreshCw aria-hidden />
            Try again
          </Button>
        )}
        {aiProblem && (
          <Button size="sm" variant="secondary" onPress={onUseTemplates}>
            Use templates instead
          </Button>
        )}
      </div>
    </div>
  );
}

function Working({ title, detail }: { title: string; detail: string }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-md bg-surface-muted px-4 py-3">
      <Spinner className="mt-0.5 size-4 shrink-0 text-brand" />
      <div className="flex flex-col gap-0.5">
        <p className="text-base font-medium text-ink">{title}</p>
        <p className="text-sm text-ink-muted">{detail}</p>
      </div>
    </div>
  );
}

function StartDirections({ grid }: { grid: GridDetail }) {
  const generate = useGenerateDirections(grid.id);
  const run = (useTemplates = false) => generate.mutate({ useTemplates });

  return (
    <Card>
      <CardBody className="flex flex-col items-start gap-4 py-6">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-lg font-semibold text-ink">Creative directions</h2>
          <p className="max-w-2xl text-base text-ink-muted">
            The brand is studied first, then three different directions are proposed, each with a
            palette, moodboard and layout rules. You&rsquo;ll compare a full grid for each before
            choosing.
          </p>
        </div>
        {generate.isPending ? (
          <Working
            title="Studying the brand and drafting directions…"
            detail="With AI this usually takes under a minute. You can leave this page; the results are saved."
          />
        ) : generate.isError ? (
          <GenerationError
            error={generate.error}
            onRetry={() => run()}
            onUseTemplates={() => run(true)}
          />
        ) : (
          <Button variant="primary" onPress={() => run()}>
            <Sparkles aria-hidden />
            Create directions
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

// ── Step 4b: compare one plan per direction, then choose ───────────────────────

type PreviewProps = {
  grid: GridDetail;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: BrandDetail["logoPlacement"];
};

function CompareDirections({
  grid,
  assets,
  logos,
  placement,
  onChosen,
}: PreviewProps & { onChosen: () => void }) {
  const plans = useGeneratePlans(grid.id);
  const regenerate = useGenerateDirections(grid.id);
  const select = useSelectDirection(grid.id);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const missingPlans = grid.directions.filter((direction) => direction.tiles.length === 0).length;
  const busy = plans.isPending || regenerate.isPending;

  // Template directions get template plans, so a designer who chose templates because the
  // AI was busy isn't sent back to it. AI directions are planned with AI.
  const templatesOnly = grid.directions.every((direction) => direction.source === "mock");
  const runPlans = (useTemplates = templatesOnly) =>
    plans.mutate(
      { useTemplates },
      {
        onSuccess: ({ failed }) => {
          if (failed > 0) {
            toast.error(
              failed === 1 ? "One plan couldn't be made" : `${failed} plans couldn't be made`,
              "Try again to plan the rest.",
            );
          }
        },
      },
    );

  async function choose(direction: GridDirection) {
    try {
      await select.mutateAsync(direction.id);
      toast.success(`${direction.name} chosen`, "Here is the full grid.");
      onChosen();
    } catch (error) {
      toast.error(
        "Direction couldn't be chosen",
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {grid.brandAnalysis && <BrandAnalysisCard analysis={grid.brandAnalysis} assets={assets} />}

      <section aria-labelledby="directions-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="directions-heading" className="text-lg font-semibold text-ink">
              Directions
            </h2>
            <p className="text-base text-ink-muted">
              {missingPlans > 0
                ? "Plan a full grid for each direction to compare them side by side."
                : "Compare the grids, then choose one to take forward."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onPress={() => setConfirmReplace(true)} isDisabled={busy}>
              <RefreshCw aria-hidden />
              New directions
            </Button>
            {missingPlans > 0 && (
              <Button
                variant="primary"
                onPress={() => runPlans()}
                isPending={plans.isPending}
                isDisabled={busy}
              >
                <LayoutGrid aria-hidden />
                {missingPlans === grid.directions.length
                  ? "Plan all grids"
                  : "Plan remaining grids"}
              </Button>
            )}
          </div>
        </div>

        {plans.isPending && (
          <Working
            title={`Planning ${missingPlans} ${missingPlans === 1 ? "grid" : "grids"} at once…`}
            detail={
              templatesOnly
                ? "This takes a few seconds."
                : "With AI this can take up to two minutes. You can leave this page; the results are saved."
            }
          />
        )}
        {regenerate.isPending && (
          <Working
            title="Drafting new directions…"
            detail="The current directions stay until the new ones are ready."
          />
        )}
        {plans.isError && (
          <GenerationError
            error={plans.error}
            onRetry={() => runPlans()}
            onUseTemplates={() => runPlans(true)}
          />
        )}
        {regenerate.isError && (
          <GenerationError
            error={regenerate.error}
            onRetry={() => regenerate.mutate({})}
            onUseTemplates={() => regenerate.mutate({ useTemplates: true })}
          />
        )}

        <ul className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {grid.directions.map((direction) => (
            <li key={direction.id} className="min-w-0">
              <DirectionCard
                direction={direction}
                assets={assets}
                selected={direction.id === grid.selectedDirectionId}
                footer={
                  direction.tiles.length > 0 ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-medium text-ink">Grid plan</h4>
                        <Badge tone="concept">Concept</Badge>
                      </div>
                      <GridPreview
                        tiles={direction.tiles}
                        assets={assets}
                        logos={logos}
                        placement={placement}
                        compact
                        label={`${direction.name} grid plan`}
                      />
                      <Button
                        variant={
                          direction.id === grid.selectedDirectionId ? "secondary" : "primary"
                        }
                        onPress={() => void choose(direction)}
                        isPending={select.isPending && select.variables === direction.id}
                        isDisabled={busy || select.isPending}
                      >
                        {direction.id === grid.selectedDirectionId
                          ? "Keep this direction"
                          : `Choose ${direction.name}`}
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-ink-subtle">Grid not planned yet.</p>
                  )
                }
              />
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        isOpen={confirmReplace}
        onOpenChange={setConfirmReplace}
        title="Create new directions?"
        description="The brand is studied again and three new directions replace these, along with their grid plans and any choice made. This can't be undone."
        confirmLabel="Replace directions"
        destructive
        onConfirm={() => {
          setConfirmReplace(false);
          regenerate.mutate({});
        }}
      />
    </div>
  );
}
