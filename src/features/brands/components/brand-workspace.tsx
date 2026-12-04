"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  EllipsisVertical,
  LayoutGrid,
  Pencil,
  SearchX,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { SectionNav } from "@/components/layout/section-nav";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Menu, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import type { BrandDetail } from "@/domain/brands";
import { useIsAdmin } from "@/features/account/api";
import { ApiClientError } from "@/lib/api/client";

import { useArchiveBrand, useBrand, useDeleteBrand } from "../api";

type BrandWorkspaceProps = {
  brandId: string;
  children: (brand: BrandDetail) => React.ReactNode;
};

/**
 * Loads a brand once for its workspace pages and renders the shared header, actions and
 * section tabs. Handles the loading, missing and failed states for every brand page.
 */
export function BrandWorkspace({ brandId, children }: BrandWorkspaceProps) {
  const { data: brand, isPending, isError, error, refetch } = useBrand(brandId);

  if (isPending) return <HeaderSkeleton />;

  if (isError) {
    const missing = error instanceof ApiClientError && error.status === 404;
    return (
      <>
        <BackLink />
        <EmptyState
          tone={missing ? "neutral" : "danger"}
          icon={missing ? <SearchX /> : <TriangleAlert />}
          title={missing ? "Brand not found" : "This brand couldn't load"}
          description={missing ? "It may have been deleted. Check the brand list." : error.message}
          action={
            missing ? (
              <ButtonLink href="/brands">Go to brands</ButtonLink>
            ) : (
              <Button onPress={() => refetch()}>Try again</Button>
            )
          }
        />
      </>
    );
  }

  return (
    <>
      <BackLink />
      <BrandHeader brand={brand} />
      <div className="pt-8">{children(brand)}</div>
    </>
  );
}

function BackLink() {
  return (
    <ButtonLink href="/brands" variant="ghost" size="sm" className="mb-4 -ml-2">
      <ArrowLeft aria-hidden />
      Brands
    </ButtonLink>
  );
}

function BrandHeader({ brand }: { brand: BrandDetail }) {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const archive = useArchiveBrand(brand.id);
  const remove = useDeleteBrand(brand.id);
  const [confirm, setConfirm] = useState<"archive" | "delete" | null>(null);
  const archived = brand.status === "archived";

  async function setArchived(next: boolean) {
    try {
      await archive.mutateAsync(next);
      setConfirm(null);
      toast.success(next ? "Brand archived" : "Brand restored");
    } catch (error) {
      toast.error(
        next ? "Brand couldn't be archived" : "Brand couldn't be restored",
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  async function deletePermanently() {
    try {
      await remove.mutateAsync();
      setConfirm(null);
      toast.success("Brand deleted");
      router.push("/brands");
    } catch (error) {
      toast.error("Brand couldn't be deleted", error instanceof Error ? error.message : undefined);
    }
  }

  return (
    <header className="flex flex-col gap-6">
      {archived && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft px-4 py-3 text-base text-warning"
        >
          <span className="flex items-center gap-2">
            <Archive className="size-4" aria-hidden />
            This brand is archived. It&rsquo;s hidden from lists and new grids.
          </span>
          <Button size="sm" onPress={() => setArchived(false)} isPending={archive.isPending}>
            <ArchiveRestore aria-hidden />
            Restore
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl break-words text-ink">{brand.name}</h1>
            {brand.isSample && <Badge tone="info">Sample</Badge>}
            {!brand.aiEnabled && <Badge>AI off</Badge>}
          </div>
          {(brand.industry || brand.instagramHandle) && (
            <p className="text-md text-ink-muted">
              {brand.industry}
              {brand.industry && brand.instagramHandle && " · "}
              {brand.instagramHandle && (
                <span className="text-ink-subtle">{brand.instagramHandle}</span>
              )}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!archived && (
            <ButtonLink href={`/grids/new?brand=${brand.id}`} variant="primary">
              <LayoutGrid aria-hidden />
              New grid
            </ButtonLink>
          )}
          <ButtonLink href={`/brands/${brand.id}/edit`}>
            <Pencil aria-hidden />
            Edit
          </ButtonLink>
          <MenuTrigger>
            <Button iconOnly variant="ghost" aria-label="More brand actions">
              <EllipsisVertical aria-hidden />
            </Button>
            <Menu placement="bottom end">
              {archived ? (
                <MenuItem icon={<ArchiveRestore />} onAction={() => setArchived(false)}>
                  Restore brand
                </MenuItem>
              ) : (
                <MenuItem icon={<Archive />} onAction={() => setConfirm("archive")}>
                  Archive brand
                </MenuItem>
              )}
              {isAdmin && (
                <>
                  <MenuSeparator />
                  <MenuItem tone="danger" icon={<Trash2 />} onAction={() => setConfirm("delete")}>
                    Delete permanently
                  </MenuItem>
                </>
              )}
            </Menu>
          </MenuTrigger>
        </div>
      </div>

      <SectionNav
        label="Brand sections"
        items={[
          { href: `/brands/${brand.id}`, label: "Overview", exact: true },
          {
            href: `/brands/${brand.id}/assets`,
            label: brand.assetCount > 0 ? `Assets (${brand.assetCount})` : "Assets",
          },
          { href: `/brands/${brand.id}/memory`, label: "Memory" },
        ]}
      />

      <ConfirmDialog
        isOpen={confirm === "archive"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Archive ${brand.name}?`}
        description="It's hidden from brand lists and can't be used for new grids. Assets and grids are kept, and you can restore it any time."
        confirmLabel="Archive brand"
        onConfirm={() => setArchived(true)}
        isPending={archive.isPending}
      />
      <ConfirmDialog
        isOpen={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Delete ${brand.name} permanently?`}
        description={`This deletes the brand, its ${plural(brand.assetCount, "asset")} and ${plural(brand.gridCount, "grid")}, including stored files. This can't be undone.`}
        confirmLabel="Delete brand"
        destructive
        onConfirm={deletePermanently}
        isPending={remove.isPending}
      />
    </header>
  );
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function HeaderSkeleton() {
  return (
    <div role="status" aria-label="Loading brand" className="flex flex-col gap-6">
      <Skeleton className="h-7 w-20" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-10 w-full" />
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
