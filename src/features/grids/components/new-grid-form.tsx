"use client";

import { ChevronDown, CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { z } from "zod";

import { Button, ButtonLink } from "@/components/ui/button";
import { FormSection } from "@/components/ui/form-section";
import { NumberField } from "@/components/ui/number-field";
import { Radio, RadioGroup } from "@/components/ui/radio-group";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import {
  CONTENT_LANGUAGE_LABELS,
  MAX_PINNED_POSTS,
  POST_TYPE_LABELS,
  POST_TYPES,
  type ContentLanguage,
  type PlanningMode,
  type PostType,
} from "@/domain/constants";
import {
  formatMonth,
  gridCreateSchema,
  MAX_POSTS_PER_GRID,
  MAX_POSTS_PER_TYPE,
  monthOptions,
  rowSuggestions,
  spreadPostTypes,
  totalPosts,
  type GridCreateInput,
  type PostCounts,
} from "@/domain/grids";
import { useAssets } from "@/features/assets/api";
import { useBrand, useBrands } from "@/features/brands/api";
import { useAiSettings } from "@/features/settings/api";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/cn";

import { useCreateGrid } from "../api";
import { BrandReadiness } from "./brand-readiness";
import { GridSteps } from "./grid-steps";

type Topic = { topic: string; language: ContentLanguage | null };
const EMPTY_TOPIC: Topic = { topic: "", language: null };

type FormState = {
  brandId: string;
  month: string;
  title: string;
  /** Once the designer types a title, changing the month no longer replaces it. */
  titleEdited: boolean;
  planningMode: PlanningMode;
  counts: PostCounts;
  pinnedCount: number;
  pillars: string;
  /** One per post, in publishing order (see spreadPostTypes). */
  topics: Topic[];
  notes: string;
  campaignName: string;
  campaignDate: string;
  campaignContext: string;
};

type ErrorKey =
  | "brandId"
  | "title"
  | "month"
  | "counts"
  | "pinnedCount"
  | "pillars"
  | "topics"
  | "notes"
  | "campaignName"
  | "campaignDate"
  | "campaignContext";
type Errors = Partial<Record<ErrorKey, string>>;

const DEFAULT_COUNTS: PostCounts = { static: 5, carousel: 2, reel: 2 };

/** Keeps each post type's topics when counts change, in the same order within the type. */
function realignTopics(oldCounts: PostCounts, oldTopics: Topic[], newCounts: PostCounts): Topic[] {
  const buckets: Record<PostType, Topic[]> = { static: [], carousel: [], reel: [] };
  spreadPostTypes(oldCounts).forEach((type, index) =>
    buckets[type].push(oldTopics[index] ?? EMPTY_TOPIC),
  );
  const used: PostCounts = { static: 0, carousel: 0, reel: 0 };
  return spreadPostTypes(newCounts).map((type) => buckets[type][used[type]++] ?? EMPTY_TOPIC);
}

const splitList = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function toInput(state: FormState): GridCreateInput {
  return {
    brandId: state.brandId,
    title: state.title,
    month: state.month,
    planningMode: state.planningMode,
    counts: state.counts,
    pinnedCount: state.pinnedCount,
    pillars: splitList(state.pillars),
    topics: state.topics,
    notes: state.notes,
    campaignName: state.campaignName,
    campaignDate: state.campaignDate,
    campaignContext: state.campaignContext,
  };
}

function firstErrors(fields: Record<string, string[] | undefined>): Errors {
  return Object.fromEntries(
    Object.entries(fields).map(([key, messages]) => [key.split(".")[0], messages?.[0]]),
  ) as Errors;
}

export function NewGridForm({ initialBrandId }: { initialBrandId?: string }) {
  const router = useRouter();
  const months = useMemo(() => monthOptions(new Date()), []);
  const [state, setState] = useState<FormState>(() => ({
    brandId: initialBrandId ?? "",
    month: months[1]!,
    title: `${formatMonth(months[1]!)} grid`,
    titleEdited: false,
    planningMode: "explore",
    counts: DEFAULT_COUNTS,
    pinnedCount: 0,
    pillars: "",
    topics: spreadPostTypes(DEFAULT_COUNTS).map(() => EMPTY_TOPIC),
    notes: "",
    campaignName: "",
    campaignDate: "",
    campaignContext: "",
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [showTopics, setShowTopics] = useState(false);
  const topicsId = useId();

  const brands = useBrands("active");
  const brand = useBrand(state.brandId);
  const assets = useAssets(state.brandId);
  const aiSettings = useAiSettings();
  const createGrid = useCreateGrid();

  const selectedBrand = brand.data;
  const brandReady = Boolean(selectedBrand?.hasPrimaryLogo && selectedBrand.status === "active");
  const total = totalPosts(state.counts);
  const suggestions = rowSuggestions(state.counts);
  const order = useMemo(() => spreadPostTypes(state.counts), [state.counts]);
  const languages = selectedBrand?.contentLanguages ?? [];

  function update(patch: Partial<FormState>, clear: ErrorKey[] = []) {
    setState((current) => ({ ...current, ...patch }));
    if (clear.some((key) => errors[key])) {
      setErrors((current) => ({
        ...current,
        ...Object.fromEntries(clear.map((key) => [key, undefined])),
      }));
    }
  }

  function setCounts(counts: PostCounts) {
    setState((current) => ({
      ...current,
      counts,
      topics: realignTopics(current.counts, current.topics, counts),
      pinnedCount: Math.min(current.pinnedCount, totalPosts(counts)),
    }));
    setErrors((current) => ({ ...current, counts: undefined, pinnedCount: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!state.brandId) {
      setErrors({ brandId: "Choose a brand." });
      return;
    }
    const input = toInput(state);
    const parsed = gridCreateSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      toast.error("Some fields need attention", "Check the highlighted fields and try again.");
      return;
    }
    try {
      const created = await createGrid.mutateAsync(input);
      toast.success("Grid created", "Next, choose a creative direction.");
      router.push(`/grids/${created.id}`);
    } catch (error) {
      if (error instanceof ApiClientError && error.fields) setErrors(firstErrors(error.fields));
      toast.error("Grid couldn't be created", error instanceof Error ? error.message : undefined);
    }
  }

  const currentStep = !selectedBrand ? 0 : !brandReady ? 1 : 2;

  return (
    <Form onSubmit={onSubmit} validationBehavior="aria" className="flex flex-col gap-6">
      <GridSteps current={currentStep} />

      <FormSection title="Brand" description="Plans use the brand's profile, colours and assets.">
        {brands.isPending ? (
          <Skeleton className="h-15 w-72" />
        ) : brands.isError ? (
          <p className="text-base text-danger">
            Brands couldn&rsquo;t load. Refresh the page to try again.
          </p>
        ) : brands.data.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base text-ink-muted">There are no brands yet.</p>
            <ButtonLink href="/brands/new" variant="primary" size="sm">
              New brand
            </ButtonLink>
          </div>
        ) : (
          <Select
            label="Brand"
            placeholder="Choose a brand"
            selectedKey={state.brandId || null}
            onSelectionChange={(key) => {
              const brandId = String(key);
              setState((current) => ({
                ...current,
                brandId,
                // A language the new brand doesn't post in would be dropped anyway.
                topics: current.topics.map((topic) => ({ ...topic, language: null })),
              }));
              setErrors((current) => ({ ...current, brandId: undefined }));
            }}
            isInvalid={Boolean(errors.brandId)}
            errorMessage={errors.brandId}
            className="max-w-sm"
          >
            {brands.data.map((item) => (
              <SelectItem key={item.id} id={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </Select>
        )}

        {state.brandId &&
          (brand.isError ? (
            <p className="text-base text-danger">
              This brand couldn&rsquo;t load. It may have been archived or deleted.
            </p>
          ) : selectedBrand ? (
            <BrandReadiness
              brand={selectedBrand}
              assets={assets.data}
              providerConfigured={aiSettings.data?.providerConfigured}
            />
          ) : (
            <Skeleton className="h-24 w-full" />
          ))}
      </FormSection>

      <FormSection title="Month" description="A grid covers one calendar month.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Month"
            selectedKey={state.month}
            onSelectionChange={(key) => {
              const month = String(key);
              update(
                { month, ...(state.titleEdited ? {} : { title: `${formatMonth(month)} grid` }) },
                ["month", "campaignDate"],
              );
            }}
            isDisabled={!brandReady}
            isInvalid={Boolean(errors.month)}
            errorMessage={errors.month}
          >
            {months.map((month) => (
              <SelectItem key={month} id={month}>
                {formatMonth(month)}
              </SelectItem>
            ))}
          </Select>
          <TextField
            label="Title"
            value={state.title}
            onChange={(title) => update({ title, titleEdited: true }, ["title"])}
            maxLength={80}
            isDisabled={!brandReady}
            isInvalid={Boolean(errors.title)}
            errorMessage={errors.title}
          />
        </div>
      </FormSection>

      <FormSection
        title="Posts"
        description="Instagram shows 3 posts per row. The newest post appears at the top left."
      >
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          {POST_TYPES.map((type) => (
            <NumberField
              key={type}
              label={`${POST_TYPE_LABELS[type]}s`}
              value={state.counts[type]}
              onChange={(value) =>
                setCounts({ ...state.counts, [type]: Number.isNaN(value) ? 0 : value })
              }
              minValue={0}
              maxValue={MAX_POSTS_PER_TYPE}
              isDisabled={!brandReady}
            />
          ))}
          <NumberField
            label="Pinned"
            description="Shown first on the profile."
            value={state.pinnedCount}
            onChange={(value) =>
              update({ pinnedCount: Number.isNaN(value) ? 0 : value }, ["pinnedCount"])
            }
            minValue={0}
            maxValue={Math.min(MAX_PINNED_POSTS, total)}
            isDisabled={!brandReady}
            isInvalid={Boolean(errors.pinnedCount)}
            errorMessage={errors.pinnedCount}
          />
        </div>

        <div aria-live="polite" className="flex flex-col gap-2">
          {errors.counts ? (
            <p className="text-base text-danger">{errors.counts}</p>
          ) : total > MAX_POSTS_PER_GRID ? (
            <p className="text-base text-danger">Plan up to {MAX_POSTS_PER_GRID} posts per grid.</p>
          ) : suggestions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-warning-soft px-3 py-2.5">
              <CircleAlert className="size-4 shrink-0 text-warning" aria-hidden />
              <p className="text-base text-ink">{total} posts leave a gap in the top row.</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <Button
                    key={suggestion.label}
                    size="sm"
                    variant="secondary"
                    onPress={() => setCounts(suggestion.counts)}
                    isDisabled={!brandReady}
                  >
                    {suggestion.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : total > 0 ? (
            <p className="text-base text-ink-muted">
              {total} posts · {total / 3} full {total === 3 ? "row" : "rows"}
            </p>
          ) : null}
        </div>
      </FormSection>

      <FormSection title="Content" description="What the month's posts are about.">
        <RadioGroup
          label="Look"
          value={state.planningMode}
          onChange={(value) => update({ planningMode: value as PlanningMode })}
          isDisabled={!brandReady}
        >
          <Radio value="explore" hint="Propose directions that feel new for this brand.">
            Explore a fresh look
          </Radio>
          <Radio value="continue" hint="Stay close to the recent posts and grids.">
            Continue the recent look
          </Radio>
        </RadioGroup>
        <TextField
          label="Content pillars"
          optional
          description="Up to 8 themes, separated by commas. For example: recipes, farm to jar, festive."
          value={state.pillars}
          onChange={(pillars) => update({ pillars }, ["pillars"])}
          isDisabled={!brandReady}
          isInvalid={Boolean(errors.pillars)}
          errorMessage={errors.pillars}
        />
        <TextField
          label="Notes for the plan"
          optional
          multiline
          rows={3}
          value={state.notes}
          onChange={(notes) => update({ notes }, ["notes"])}
          maxLength={600}
          isDisabled={!brandReady}
          isInvalid={Boolean(errors.notes)}
          errorMessage={errors.notes}
        />

        {total > 0 && total <= MAX_POSTS_PER_GRID && (
          <div className="flex flex-col gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 w-fit"
              aria-expanded={showTopics}
              aria-controls={topicsId}
              onPress={() => setShowTopics((value) => !value)}
              isDisabled={!brandReady}
            >
              <ChevronDown
                className={cn("transition-transform", showTopics && "rotate-180")}
                aria-hidden
              />
              Topics for specific posts (optional)
            </Button>
            {showTopics && (
              <div id={topicsId} className="flex flex-col gap-3">
                <p className="text-sm text-ink-subtle">
                  Posts are listed in publishing order. Anything left empty is planned for you.
                </p>
                <ol className="flex flex-col gap-3">
                  {order.map((type, index) => (
                    <li key={index} className="grid items-start gap-3 sm:grid-cols-[1fr_auto]">
                      <TextField
                        label={`${index + 1}. ${POST_TYPE_LABELS[type]}`}
                        placeholder="Planned for you"
                        value={state.topics[index]?.topic ?? ""}
                        onChange={(topic) =>
                          update({
                            topics: state.topics.map((item, i) =>
                              i === index ? { ...item, topic } : item,
                            ),
                          })
                        }
                        maxLength={120}
                      />
                      {languages.length > 1 && (
                        <Select
                          label="Language"
                          aria-label={`Language for post ${index + 1}`}
                          selectedKey={state.topics[index]?.language ?? "any"}
                          onSelectionChange={(key) =>
                            update({
                              topics: state.topics.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      language: key === "any" ? null : (key as ContentLanguage),
                                    }
                                  : item,
                              ),
                            })
                          }
                          className="sm:w-40"
                        >
                          <SelectItem id="any">Any</SelectItem>
                          {languages.map((code) => (
                            <SelectItem key={code} id={code}>
                              {CONTENT_LANGUAGE_LABELS[code]}
                            </SelectItem>
                          ))}
                        </Select>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </FormSection>

      <FormSection title="Campaign" description="Optional. A launch, festival or sale this month.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Campaign name"
            optional
            placeholder="Makar Sankranti"
            value={state.campaignName}
            onChange={(campaignName) => update({ campaignName }, ["campaignName"])}
            maxLength={80}
            isDisabled={!brandReady}
            isInvalid={Boolean(errors.campaignName)}
            errorMessage={errors.campaignName}
          />
          <TextField
            label="Date"
            optional
            type="date"
            value={state.campaignDate}
            onChange={(campaignDate) => update({ campaignDate }, ["campaignDate"])}
            isDisabled={!brandReady}
            isInvalid={Boolean(errors.campaignDate)}
            errorMessage={errors.campaignDate}
          />
        </div>
        <TextField
          label="What's happening"
          optional
          multiline
          rows={3}
          value={state.campaignContext}
          onChange={(campaignContext) => update({ campaignContext }, ["campaignContext"])}
          maxLength={600}
          isDisabled={!brandReady}
          isInvalid={Boolean(errors.campaignContext)}
          errorMessage={errors.campaignContext}
        />
      </FormSection>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line bg-canvas/95 px-1 py-4 backdrop-blur-sm">
        {selectedBrand && !brandReady && (
          <p className="mr-auto text-sm text-ink-muted">
            {selectedBrand.status === "archived"
              ? "Restore this brand to plan a grid."
              : "Upload a primary logo to continue."}
          </p>
        )}
        <ButtonLink href={initialBrandId ? `/brands/${initialBrandId}` : "/"} variant="ghost">
          Cancel
        </ButtonLink>
        <Button
          type="submit"
          variant="primary"
          isPending={createGrid.isPending}
          isDisabled={!brandReady}
        >
          Create grid
        </Button>
      </div>
    </Form>
  );
}
