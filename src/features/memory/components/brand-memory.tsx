"use client";

import {
  Check,
  ChevronRight,
  History,
  Lightbulb,
  MessageSquareWarning,
  Pencil,
  RefreshCw,
  TriangleAlert,
  X,
} from "lucide-react";
import NextLink from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import type { BrandDetail } from "@/domain/brands";
import {
  MEMORY_RULE_GROUP_LABELS,
  MEMORY_RULE_GROUPS,
  MEMORY_RULE_MAX_LENGTH,
  MEMORY_RULE_MAX_PER_GROUP,
  SEND_BACK_REASON_LABELS,
  TILE_TAG_KIND_LABELS,
  TILE_TAG_KINDS,
  TILE_TAG_VALUE_LABELS,
  type MemoryRuleGroup,
  type SendBackReason,
} from "@/domain/constants";
import { formatDay, formatMonth } from "@/domain/grids";
import type {
  ApprovedGridItem,
  BrandMemoryView,
  FeedbackHistoryItem,
  MemoryRules,
  RuleSuggestionItem,
} from "@/domain/memory";

import { useBrandMemory, useSuggestionAction, useUpdateRules } from "../api";

/** The brand's Memory tab: what new plans learn from its approved work (Phase 3). */
export function BrandMemory({ brand }: { brand: BrandDetail }) {
  const { data, isPending, isError, error, refetch, isRefetching } = useBrandMemory(brand.id);

  if (isPending) {
    return (
      <div role="status" aria-label="Loading brand memory" className="flex flex-col gap-6">
        <Skeleton className="h-40" />
        <Skeleton className="h-56" />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        tone="danger"
        icon={<TriangleAlert />}
        title="Brand memory couldn't load"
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

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-base text-ink-muted">
        What new plans for {brand.name} learn from. Only approved grids are used, and the rules are
        the team&apos;s own.
      </p>
      {data.suggestions.length > 0 && <Suggestions brandId={brand.id} items={data.suggestions} />}
      <Rules brandId={brand.id} rules={data.rules} />
      <RecentUseCard memory={data} />
      <ApprovedGrids items={data.approvedGrids} />
      <FeedbackHistory items={data.feedback} />
    </div>
  );
}

// ── Suggestions ────────────────────────────────────────────────────────────────

function Suggestions({ brandId, items }: { brandId: string; items: RuleSuggestionItem[] }) {
  const act = useSuggestionAction(brandId);
  const pendingId = act.isPending ? act.variables?.id : undefined;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-0.5">
          <CardTitle>Suggested rules</CardTitle>
          <p className="text-sm text-ink-muted">
            Learned from approved grids. Accept the ones that are true for this brand.
          </p>
        </div>
      </CardHeader>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-3">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
            <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
              <p className="text-base break-words text-ink">{item.text}</p>
              <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <Badge>{MEMORY_RULE_GROUP_LABELS[item.group]}</Badge>
                {item.gridTitle ? `From ${item.gridTitle}` : "From an approved grid"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Dismiss: ${item.text}`}
                isDisabled={act.isPending}
                isPending={pendingId === item.id && act.variables?.action === "dismiss"}
                onPress={() =>
                  act.mutate(
                    { id: item.id, action: "dismiss" },
                    {
                      onError: (error) =>
                        toast.error("Suggestion couldn't be dismissed", error.message),
                    },
                  )
                }
              >
                <X aria-hidden />
                Dismiss
              </Button>
              <Button
                size="sm"
                aria-label={`Accept: ${item.text}`}
                isDisabled={act.isPending}
                isPending={pendingId === item.id && act.variables?.action === "accept"}
                onPress={() =>
                  act.mutate(
                    { id: item.id, action: "accept" },
                    {
                      onSuccess: () => toast.success("Rule added"),
                      onError: (error) => toast.error("Rule couldn't be added", error.message),
                    },
                  )
                }
              >
                <Check aria-hidden />
                Accept
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ── Rules ──────────────────────────────────────────────────────────────────────

function Rules({ brandId, rules }: { brandId: string; rules: MemoryRules }) {
  const [editing, setEditing] = useState(false);
  const empty = MEMORY_RULE_GROUPS.every((group) => rules[group].length === 0);

  return (
    <Card>
      <CardHeader className="items-center">
        <div className="flex flex-col gap-0.5">
          <CardTitle>Visual rules</CardTitle>
          <p className="text-sm text-ink-muted">New plans follow these.</p>
        </div>
        <Button size="sm" onPress={() => setEditing(true)}>
          <Pencil aria-hidden />
          Edit rules
        </Button>
      </CardHeader>
      <CardBody>
        {empty ? (
          <p className="text-base text-ink-muted">
            No rules yet. Add your own, or accept suggestions after a grid is approved.
          </p>
        ) : (
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {MEMORY_RULE_GROUPS.map((group) => (
              <div key={group} className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-sm font-medium text-ink">{MEMORY_RULE_GROUP_LABELS[group]}</dt>
                {rules[group].length === 0 ? (
                  <dd className="text-base text-ink-subtle">None yet</dd>
                ) : (
                  <dd>
                    <ul className="flex list-disc flex-col gap-1 pl-5 text-base text-ink marker:text-ink-subtle">
                      {rules[group].map((rule) => (
                        <li key={rule} className="break-words">
                          {rule}
                        </li>
                      ))}
                    </ul>
                  </dd>
                )}
              </div>
            ))}
          </dl>
        )}
      </CardBody>
      {editing && <RulesDialog brandId={brandId} rules={rules} onClose={() => setEditing(false)} />}
    </Card>
  );
}

const toLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

function groupError(text: string): string | undefined {
  const lines = toLines(text);
  if (lines.length > MEMORY_RULE_MAX_PER_GROUP) {
    return `Keep it to ${MEMORY_RULE_MAX_PER_GROUP} rules.`;
  }
  if (lines.some((line) => line.length > MEMORY_RULE_MAX_LENGTH)) {
    return `Keep each rule under ${MEMORY_RULE_MAX_LENGTH} characters.`;
  }
  return undefined;
}

function RulesDialog({
  brandId,
  rules,
  onClose,
}: {
  brandId: string;
  rules: MemoryRules;
  onClose: () => void;
}) {
  const update = useUpdateRules(brandId);
  const [drafts, setDrafts] = useState<Record<MemoryRuleGroup, string>>(
    () =>
      Object.fromEntries(
        MEMORY_RULE_GROUPS.map((group) => [group, rules[group].join("\n")]),
      ) as Record<MemoryRuleGroup, string>,
  );
  const errors = Object.fromEntries(
    MEMORY_RULE_GROUPS.map((group) => [group, groupError(drafts[group])]),
  ) as Record<MemoryRuleGroup, string | undefined>;
  const invalid = MEMORY_RULE_GROUPS.some((group) => errors[group]);

  return (
    <DialogModal
      isOpen
      onOpenChange={(open) => !open && onClose()}
      isDismissable={!update.isPending}
    >
      <Dialog>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (invalid) return;
            const next = Object.fromEntries(
              MEMORY_RULE_GROUPS.map((group) => [group, toLines(drafts[group])]),
            ) as MemoryRules;
            update.mutate(next, {
              onSuccess: () => {
                toast.success("Rules saved");
                onClose();
              },
              onError: (error) => toast.error("Rules couldn't be saved", error.message),
            });
          }}
        >
          <DialogHeader
            title="Edit visual rules"
            description="One rule per line. Keep each one short and specific, for example: Leave space around the logo."
          />
          <DialogBody className="flex flex-col gap-5">
            {MEMORY_RULE_GROUPS.map((group) => (
              <TextField
                key={group}
                label={MEMORY_RULE_GROUP_LABELS[group]}
                value={drafts[group]}
                onChange={(value) => setDrafts((current) => ({ ...current, [group]: value }))}
                multiline
                rows={3}
                optional
                isDisabled={update.isPending}
                isInvalid={!!errors[group]}
                errorMessage={errors[group]}
              />
            ))}
          </DialogBody>
          <DialogFooter>
            <Button onPress={onClose} isDisabled={update.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isPending={update.isPending}
              isDisabled={invalid}
            >
              Save rules
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </DialogModal>
  );
}

// ── Recent use ─────────────────────────────────────────────────────────────────

function RecentUseCard({ memory }: { memory: BrandMemoryView }) {
  const { recent, assetNames } = memory;
  const gridCount = recent.grids.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-0.5">
          <CardTitle>Recent use</CardTitle>
          <p className="text-sm text-ink-muted">
            {gridCount > 0
              ? `From the last ${gridCount} approved ${gridCount === 1 ? "grid" : "grids"} (${recent.postCount} posts). New plans use the most common looks less.`
              : "What recent approved grids used, so new plans don't repeat it."}
          </p>
        </div>
      </CardHeader>
      <CardBody>
        {gridCount === 0 ? (
          <p className="flex items-start gap-3 text-base text-ink-muted">
            <History className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
            No approved grids yet. Approve a grid to start the brand&apos;s memory.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {TILE_TAG_KINDS.map((kind) => {
                const tags = recent.tags.filter((tag) => tag.kind === kind);
                if (tags.length === 0) return null;
                return (
                  <div key={kind} className="flex flex-col gap-1.5">
                    <dt className="text-sm font-medium text-ink">{TILE_TAG_KIND_LABELS[kind]}</dt>
                    <dd>
                      <ul className="flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <li key={tag.value}>
                            <Badge tone={tag.overused ? "warning" : "neutral"}>
                              {TILE_TAG_VALUE_LABELS[tag.value] ?? tag.value} · {tag.count}
                              {tag.overused && <span className="sr-only"> (used a lot)</span>}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                );
              })}
            </dl>
            {recent.tags.some((tag) => tag.overused) && (
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <Badge tone="warning">Used a lot</Badge>
                New plans use these less.
              </p>
            )}
            {recent.assets.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h3 className="text-sm font-medium text-ink">Assets in recent posts</h3>
                <ul className="flex flex-col gap-1 text-base">
                  {recent.assets.slice(0, 8).map((use) => (
                    <li key={use.assetId} className="flex min-w-0 flex-wrap gap-x-2">
                      <span className="min-w-0 truncate text-ink">{assetNames[use.assetId]}</span>
                      <span className="text-ink-muted">
                        {use.count} {use.count === 1 ? "post" : "posts"} · last in{" "}
                        {formatMonth(use.lastPeriod)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

// ── Approved grids and feedback ────────────────────────────────────────────────

function ApprovedGrids({ items }: { items: ApprovedGridItem[] }) {
  return (
    <section aria-labelledby="approved-grids-heading" className="flex flex-col gap-3">
      <h2 id="approved-grids-heading" className="font-display text-lg text-ink">
        Approved grids
      </h2>
      {items.length === 0 ? (
        <EmptyState
          icon={<History />}
          title="No approved grids yet"
          description="When a grid is approved, it's kept here and used as memory for the next month."
        />
      ) : (
        <ApprovedGridRows items={items} />
      )}
    </section>
  );
}

/** Approved grids as link rows. Shared with the History page. */
export function ApprovedGridRows({
  items,
  showBrand = false,
}: {
  items: ApprovedGridItem[];
  showBrand?: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {items.map((item) => (
        <li key={item.id}>
          <NextLink
            href={`/grids/${item.id}`}
            className="group flex items-center gap-4 px-4 py-3.5 outline-none hover:bg-surface-muted focus-visible:focus-ring focus-visible:-outline-offset-2"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-base font-medium text-ink">
                {showBrand ? `${item.brandName} · ` : ""}
                {item.title}
              </span>
              <span className="text-sm text-ink-muted">
                {formatMonth(item.periodStart.slice(0, 7))} · {item.versionName}
                {item.directionName ? ` · ${item.directionName}` : ""} · {item.postCount}{" "}
                {item.postCount === 1 ? "post" : "posts"}
              </span>
              <span className="text-sm text-ink-muted">
                Approved by {item.approvedByName ?? "a former designer"} on{" "}
                {formatDay(item.approvedAt)}
              </span>
            </div>
            <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
          </NextLink>
        </li>
      ))}
    </ul>
  );
}

function FeedbackHistory({ items }: { items: FeedbackHistoryItem[] }) {
  return (
    <section aria-labelledby="feedback-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="feedback-heading" className="font-display text-lg text-ink">
          Feedback history
        </h2>
        <p className="text-sm text-ink-muted">
          Why grids were sent back. New plans are told to avoid the same problems.
        </p>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={<MessageSquareWarning />}
          title="No grids sent back yet"
          description="When a reviewer sends a grid back, their reasons and note are kept here."
        />
      ) : (
        <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-1.5 px-4 py-3.5">
              <NextLink
                href={`/grids/${item.gridProjectId}`}
                className="w-fit text-base font-medium text-ink underline-offset-2 outline-none hover:underline focus-visible:focus-ring"
              >
                {item.gridTitle} · {formatMonth(item.periodStart.slice(0, 7))}
              </NextLink>
              {item.reasons.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Reasons">
                  {item.reasons.map((reason) => (
                    <li key={reason}>
                      <Badge tone="warning">
                        {SEND_BACK_REASON_LABELS[reason as SendBackReason] ?? reason}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
              {item.note && <p className="text-base break-words text-ink">{item.note}</p>}
              <p className="text-sm text-ink-muted">
                Sent back by {item.authorName ?? "a former designer"} on {formatDay(item.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
