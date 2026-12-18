"use client";

import { ArrowLeft, RefreshCw, SearchX, Sparkles, TriangleAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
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

import {
  useGenerateDirections,
  useGeneratePlans,
  useGrid,
  useSelectDirection,
  useTileImage,
} from "../api";
import { BrandFontProvider, useLoadBrandFont } from "../brand-font";
import { GridEditor } from "./grid-editor";
import { GridSteps } from "./grid-steps";
import { IdeaCard } from "./idea-card";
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
  // Set when an idea is picked here, so its images are made once, not on every visit.
  const [makeImages, setMakeImages] = useState(false);
  const autoStart = useSearchParams().get("start") === "1";

  const selected =
    grid.directions.find((direction) => direction.id === grid.selectedDirectionId) ?? null;
  const sketched =
    grid.directions.length > 0 && grid.directions.every((direction) => direction.tiles.length > 0);
  const step = selected && !comparing ? 2 : 1;
  const postCount = grid.contentPlan.items.length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <ButtonLink href={`/brands/${brand.id}`} variant="ghost" size="sm" className="-ml-2 w-fit">
          <ArrowLeft aria-hidden />
          {brand.name}
        </ButtonLink>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-2xl text-balance text-ink">{grid.title}</h1>
          <p className="text-md text-ink-muted">
            {brand.name} · {formatMonth(grid.periodStart.slice(0, 7))} · {postCount}{" "}
            {postCount === 1 ? "post" : "posts"}
            {grid.campaignName && ` · ${grid.campaignName}`}
          </p>
          {grid.campaignContext && (
            <p
              className="line-clamp-2 max-w-3xl text-base text-ink-subtle"
              title={grid.campaignContext}
            >
              <span className="sr-only">Brief: </span>“{grid.campaignContext}”
            </p>
          )}
        </div>
        <GridSteps current={step} />
      </div>

      {selected && !comparing ? (
        <div className="flex flex-col gap-4">
          {makeImages && brand.aiEnabled && (
            <ImageRun grid={grid} onDone={() => setMakeImages(false)} />
          )}
          <GridEditor
            grid={grid}
            direction={selected}
            assets={assetMap}
            logos={logos}
            placement={placement}
            brandName={brand.name}
            onCompare={() => setComparing(true)}
          />
        </div>
      ) : sketched ? (
        <ChooseIdea
          grid={grid}
          assets={assetMap}
          logos={logos}
          placement={placement}
          onChosen={() => {
            setComparing(false);
            setMakeImages(true);
          }}
        />
      ) : (
        <MakeIdeas grid={grid} autoStart={autoStart} />
      )}
    </div>
  );
}

// ── Errors and progress ─────────────────────────────────────────────────────────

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

/** Three placeholder cards while ideas are made, so the page already has its final shape. */
function IdeaPlaceholders() {
  return (
    <ul className="grid gap-4 lg:grid-cols-3" aria-hidden>
      {[0, 1, 2].map((index) => (
        <li
          key={index}
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5"
        >
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <div className="mt-2 grid grid-cols-3 gap-1">
            {Array.from({ length: 9 }, (_, cell) => (
              <Skeleton key={cell} className="aspect-4/5 rounded-xs" />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ── Step 2: ideas ───────────────────────────────────────────────────────────────

/**
 * Makes the ideas: first three concepts, then a full grid sketch for each, one after the
 * other without the designer pressing anything in between.
 */
function MakeIdeas({ grid, autoStart }: { grid: GridDetail; autoStart: boolean }) {
  const router = useRouter();
  const directions = useGenerateDirections(grid.id);
  const plans = useGeneratePlans(grid.id);
  const started = useRef(false);
  const busy = directions.isPending || plans.isPending;

  const sketch = useCallback(
    (useTemplates: boolean) =>
      plans.mutate(
        { useTemplates },
        {
          onSuccess: ({ failed }) => {
            if (failed > 0) {
              toast.error(
                failed === 1
                  ? "One idea couldn't be sketched"
                  : `${failed} ideas couldn't be sketched`,
                "Try again to sketch the rest.",
              );
            }
          },
        },
      ),
    [plans],
  );

  const run = useCallback(
    (useTemplates = false) => {
      if (grid.directions.length > 0) {
        // Ideas exist (for example the page was left mid-way); only the sketches are missing.
        sketch(useTemplates || grid.directions.every((d) => d.source === "mock"));
        return;
      }
      directions.mutate(
        { useTemplates },
        {
          // Template ideas get template sketches, so a busy AI doesn't fail the second half.
          onSuccess: (result) =>
            sketch(useTemplates || result.directions.every((d) => d.source === "mock")),
        },
      );
    },
    [directions, grid.directions, sketch],
  );

  // Arriving from the brief starts the ideas at once. The flag is then removed from the
  // address, so reloading the page doesn't start (and pay for) a second run.
  useEffect(() => {
    if (!autoStart || started.current) return;
    started.current = true;
    router.replace(`/grids/${grid.id}`, { scroll: false });
    run();
  }, [autoStart, grid.id, router, run]);

  const error = directions.error ?? plans.error;

  return (
    <section aria-labelledby="ideas-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="ideas-heading" className="text-lg font-semibold text-ink">
          Ideas
        </h2>
        <p className="text-base text-ink-muted">
          Three different takes on your brief, each sketched as a full grid. Pick one to make it.
        </p>
      </div>

      {directions.isPending ? (
        <Working
          title="Reading the brand and finding three ideas…"
          detail="Usually under a minute. You can leave this page; the results are saved."
        />
      ) : plans.isPending ? (
        <Working
          title="Sketching each idea as a full grid…"
          detail="Up to two minutes. You can leave this page; the results are saved."
        />
      ) : error ? (
        <GenerationError error={error} onRetry={() => run()} onUseTemplates={() => run(true)} />
      ) : (
        <div>
          <Button variant="primary" onPress={() => run()}>
            <Sparkles aria-hidden />
            {grid.directions.length > 0 ? "Finish the ideas" : "Generate ideas"}
          </Button>
        </div>
      )}

      {(busy || !error) && <IdeaPlaceholders />}
    </section>
  );
}

type PreviewProps = {
  grid: GridDetail;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: BrandDetail["logoPlacement"];
};

function ChooseIdea({
  grid,
  assets,
  logos,
  placement,
  onChosen,
}: PreviewProps & { onChosen: () => void }) {
  const directions = useGenerateDirections(grid.id);
  const plans = useGeneratePlans(grid.id);
  const select = useSelectDirection(grid.id);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const busy = directions.isPending || plans.isPending;
  const templatesOnly = grid.directions.every((direction) => direction.source === "mock");

  function newIdeas(useTemplates = false) {
    directions.mutate(
      { useTemplates },
      {
        onSuccess: (result) =>
          plans.mutate({
            useTemplates: useTemplates || result.directions.every((d) => d.source === "mock"),
          }),
      },
    );
  }

  async function choose(direction: GridDirection) {
    try {
      await select.mutateAsync(direction.id);
      toast.success(`Going with ${direction.name}`, "Images for the posts are on their way.");
      onChosen();
    } catch (error) {
      toast.error("Idea couldn't be picked", error instanceof Error ? error.message : undefined);
    }
  }

  return (
    <section aria-labelledby="ideas-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="ideas-heading" className="text-lg font-semibold text-ink">
            Pick an idea
          </h2>
          <p className="text-base text-ink-muted">
            Each is a different take on your brief. You can edit every post after.
          </p>
        </div>
        <Button variant="ghost" onPress={() => setConfirmReplace(true)} isDisabled={busy}>
          <RefreshCw aria-hidden />
          New ideas
        </Button>
      </div>

      {directions.isPending && (
        <Working
          title="Finding three new ideas…"
          detail="These ideas stay until the new ones are ready."
        />
      )}
      {plans.isPending && <Working title="Sketching the new ideas…" detail="Up to two minutes." />}
      {(directions.error ?? plans.error) && (
        <GenerationError
          error={(directions.error ?? plans.error)!}
          onRetry={() => newIdeas(templatesOnly)}
          onUseTemplates={() => newIdeas(true)}
        />
      )}

      <ul className="grid gap-4 lg:grid-cols-3">
        {grid.directions.map((direction) => (
          <li key={direction.id} className="min-w-0">
            <IdeaCard
              direction={direction}
              assets={assets}
              logos={logos}
              placement={placement}
              selected={direction.id === grid.selectedDirectionId}
              action={
                <Button
                  variant={direction.id === grid.selectedDirectionId ? "secondary" : "primary"}
                  onPress={() => void choose(direction)}
                  isPending={select.isPending && select.variables === direction.id}
                  isDisabled={busy || select.isPending}
                  className="w-full"
                >
                  {direction.id === grid.selectedDirectionId ? "Keep this idea" : "Use this idea"}
                </Button>
              }
            />
          </li>
        ))}
      </ul>

      <ConfirmDialog
        isOpen={confirmReplace}
        onOpenChange={setConfirmReplace}
        title="Replace these ideas?"
        description="Three new ideas replace these, along with their sketches and any pick made. This can't be undone."
        confirmLabel="Replace ideas"
        destructive
        onConfirm={() => {
          setConfirmReplace(false);
          newIdeas(templatesOnly);
        }}
      />
    </section>
  );
}

// ── Step 3: images for the picked idea ──────────────────────────────────────────

/** Posts whose plan asks for a picture behind the product or headline, and have none yet. */
function postsNeedingImages(grid: GridDetail) {
  const tiles = grid.directions.find((d) => d.id === grid.selectedDirectionId)?.tiles ?? [];
  return tiles.filter(
    (tile) =>
      !tile.aiImageUrl &&
      !tile.isLocked &&
      !tile.lockedAttributes.includes("background") &&
      !["solid", "gradient"].includes(tile.visualTags.background ?? ""),
  );
}

/**
 * Makes the AI images for the picked idea, two at a time, with progress and a way to stop.
 * Each finished image shows on its post straight away.
 */
function ImageRun({ grid, onDone }: { grid: GridDetail; onDone: () => void }) {
  const image = useTileImage(grid.id);
  const [queue] = useState(() => postsNeedingImages(grid).map((tile) => tile.id));
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState(0);
  const [stopped, setStopped] = useState(false);
  const stopRef = useRef(false);
  const started = useRef(false);
  const { mutateAsync } = image;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (queue.length === 0) {
      onDone();
      return;
    }
    const pending = [...queue];
    const worker = async () => {
      for (let tileId = pending.shift(); tileId && !stopRef.current; tileId = pending.shift()) {
        try {
          await mutateAsync({ tileId });
          setDone((count) => count + 1);
        } catch (error) {
          setFailed((count) => count + 1);
          // Out of budget or AI switched off: the rest would fail the same way.
          if (error instanceof ApiClientError && error.code !== "ai_unavailable") {
            stopRef.current = true;
            toast.error("Images stopped", error.message);
          }
        }
      }
    };
    void Promise.all([worker(), worker()]).then(() => {
      if (!stopRef.current)
        toast.success("Images ready", "Swap or remove any image in the post panel.");
    });
  }, [mutateAsync, onDone, queue]);

  const total = queue.length;
  const finished = done + failed;
  if (total === 0) return null;
  if (finished >= total || stopped) {
    if (failed === 0 && !stopped) return null;
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-muted px-4 py-3"
      >
        <p className="text-base text-ink">
          {done} of {total} images made.
          {failed > 0 && " Make the rest from each post's panel."}
        </p>
        <Button size="sm" variant="ghost" onPress={onDone}>
          Dismiss
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-concept-soft px-4 py-3">
      <div role="status" className="flex items-center gap-3">
        <Spinner className="size-4 shrink-0 text-concept" />
        <p className="text-base text-ink">
          Making images · {finished} of {total}
          <span className="text-ink-muted"> · about 15 seconds each</span>
        </p>
      </div>
      <Button
        size="sm"
        variant="ghost"
        onPress={() => {
          stopRef.current = true;
          setStopped(true);
        }}
      >
        Stop
      </Button>
    </div>
  );
}
