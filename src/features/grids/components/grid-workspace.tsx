"use client";

import { ArrowLeft, LayoutGrid, RefreshCw, SearchX, Sparkles, TriangleAlert } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { BrandAssetItem } from "@/domain/assets";
import type { BrandDetail } from "@/domain/brands";
import { DEFAULT_LOGO_PLACEMENT } from "@/domain/constants";
import { formatMonth, type GridDetail, type GridDirection } from "@/domain/grids";
import { useAssets } from "@/features/assets/api";
import { useBrand } from "@/features/brands/api";
import { ApiClientError } from "@/lib/api/client";

import { useGenerateDirections, useGeneratePlans, useGrid, useSelectDirection } from "../api";
import { displayOrder } from "../layout";
import { BrandAnalysisCard } from "./brand-analysis-card";
import { DirectionCard, SourceBadge } from "./direction-card";
import { GridPreview } from "./grid-preview";
import { GridSteps } from "./grid-steps";
import { TileInspector } from "./tile-inspector";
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

  return <GridWorkspaceContent grid={grid.data} brand={brand.data} assets={assets.data} />;
}

function useLogos(brand: BrandDetail, assets: BrandAssetItem[]): TileLogos {
  return useMemo(() => {
    const logos = assets.filter(
      (asset) =>
        asset.kind === "logo" && (asset.status === "preferred" || asset.status === "active"),
    );
    const byVariant = (variant: string) =>
      logos.find((asset) => asset.logoVariant === variant && asset.status === "preferred") ??
      logos.find((asset) => asset.logoVariant === variant) ??
      null;
    const preferred = byVariant(brand.logoPlacement.variant) ?? byVariant("primary");
    return { onLight: preferred, onDark: byVariant("reversed") };
  }, [brand.logoPlacement.variant, assets]);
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
  const logos = useLogos(brand, assets);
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
        <ChosenGrid
          grid={grid}
          direction={selected}
          assets={assetMap}
          logos={logos}
          placement={placement}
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

// ── Step 5: the chosen grid ─────────────────────────────────────────────────────

function ChosenGrid({
  grid,
  direction,
  assets,
  logos,
  placement,
  onCompare,
}: PreviewProps & { direction: GridDirection; onCompare: () => void }) {
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  function selectFromGrid(id: string) {
    const next = selectedTileId === id ? null : id;
    setSelectedTileId(next);
    // Below the large breakpoint the details sit under the grid, out of sight: bring them into
    // view and move focus there so keyboard and screen-reader users land on them too.
    if (next && !window.matchMedia("(min-width: 64rem)").matches) {
      requestAnimationFrame(() => {
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        detailsRef.current?.scrollIntoView({
          block: "start",
          behavior: smooth ? "smooth" : "auto",
        });
        detailsRef.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      });
    }
  }
  const [showLabels, setShowLabels] = useState(true);
  const ordered = useMemo(() => displayOrder(direction.tiles), [direction.tiles]);
  const index = ordered.findIndex((tile) => tile.id === selectedTileId);
  const tile = index >= 0 ? ordered[index]! : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">{direction.name}</h2>
            <SourceBadge source={direction.source} />
            <Badge tone="concept">Concept</Badge>
          </div>
          <p className="max-w-2xl text-base text-ink-muted">
            A layout mock built from the brand&rsquo;s real logo, products and colours. It shows the
            plan, not final artwork. Select a post to see its details.
          </p>
        </div>
        <Button variant="secondary" onPress={onCompare}>
          Compare directions
        </Button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <Switch isSelected={showLabels} onChange={setShowLabels}>
            Show post numbers and labels
          </Switch>
          <GridPreview
            tiles={direction.tiles}
            assets={assets}
            logos={logos}
            placement={placement}
            showLabels={showLabels}
            selectedId={selectedTileId}
            onSelect={selectFromGrid}
            label={`${grid.title}, ${direction.name}: posts in profile order, newest first`}
          />
          <p className="text-sm text-ink-subtle">
            Pinned posts come first, then the newest post at the top left. Numbers show publishing
            order.
          </p>
        </div>

        <div ref={detailsRef} className="scroll-mt-18 lg:sticky lg:top-6">
          {tile ? (
            <TileInspector
              tile={tile}
              total={ordered.length}
              assets={assets}
              logos={logos}
              placement={placement}
              onPrevious={index > 0 ? () => setSelectedTileId(ordered[index - 1]!.id) : null}
              onNext={
                index < ordered.length - 1 ? () => setSelectedTileId(ordered[index + 1]!.id) : null
              }
              onClose={() => setSelectedTileId(null)}
            />
          ) : (
            <Card>
              <CardBody className="py-6 text-base text-ink-muted">
                Select a post in the grid to see its topic, message, headline and design notes.
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
