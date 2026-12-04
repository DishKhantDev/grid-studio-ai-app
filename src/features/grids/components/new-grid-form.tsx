"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { z } from "zod";

import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { CONTENT_LANGUAGE_LABELS, type ContentLanguage } from "@/domain/constants";
import {
  formatMonth,
  gridCreateSchema,
  GRID_SIZES,
  monthOptions,
  postMix,
  spreadPostTypes,
  titleFromBrief,
  totalPosts,
  type GridCreateInput,
} from "@/domain/grids";
import { useAssets } from "@/features/assets/api";
import { useBrand, useBrands } from "@/features/brands/api";
import { useAiSettings } from "@/features/settings/api";
import { ApiClientError } from "@/lib/api/client";

import { useCreateGrid } from "../api";
import { BrandReadiness } from "./brand-readiness";
import { GridSteps } from "./grid-steps";

/** Starting points a designer can tap, then make specific. */
const STARTERS = [
  "Festive sale with a clear offer",
  "Launch of a new product",
  "Seasonal edit for this month",
  "Behind the scenes and how it's made",
  "Customer love and reviews",
] as const;

const MIXED = "mixed";
const MIX = "mix";

type Errors = Partial<Record<"brandId" | "brief", string>>;

/**
 * Step 1 of 3: the brief. A brand, a few sentences on what the grid is for, and its size.
 * The AI turns this into three grid ideas on the next screen.
 */
export function NewGridForm({ initialBrandId }: { initialBrandId?: string }) {
  const router = useRouter();
  const months = useMemo(() => monthOptions(new Date()), []);
  const [brandId, setBrandId] = useState(initialBrandId ?? "");
  const [brief, setBrief] = useState("");
  const [size, setSize] = useState("9");
  const [formats, setFormats] = useState("posts");
  const [month, setMonth] = useState(months[1]!);
  const [language, setLanguage] = useState<ContentLanguage | typeof MIX>(MIX);
  const [errors, setErrors] = useState<Errors>({});

  const brands = useBrands("active");
  // With a single brand there is nothing to choose.
  const onlyBrand = brands.data?.length === 1 ? brands.data[0] : undefined;
  const effectiveBrandId = brandId || onlyBrand?.id || "";
  const brand = useBrand(effectiveBrandId);
  const assets = useAssets(effectiveBrandId);
  const aiSettings = useAiSettings();
  const createGrid = useCreateGrid();

  const selected = brand.data;
  const ready = Boolean(selected?.hasPrimaryLogo && selected.status === "active");
  const usesAi = Boolean(selected?.aiEnabled && aiSettings.data?.providerConfigured !== false);
  const languages = selected?.contentLanguages ?? [];

  function toInput(): GridCreateInput {
    const counts = postMix(Number(size), formats === MIXED);
    const postLanguage = language === MIX || !languages.includes(language) ? null : language;
    return {
      brandId: effectiveBrandId,
      title: titleFromBrief(brief, month),
      month,
      planningMode: "explore",
      counts,
      pinnedCount: 0,
      pillars: [],
      topics: spreadPostTypes(counts).map(() => ({ topic: "", language: postLanguage })),
      notes: null,
      campaignName: null,
      campaignDate: null,
      campaignContext: brief,
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Errors = {};
    if (!effectiveBrandId) next.brandId = "Choose a brand.";
    if (usesAi && brief.trim().length < 10) {
      next.brief = "Write a sentence or two, so the ideas have something to build on.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const input = toInput();
    const parsed = gridCreateSchema.safeParse(input);
    if (!parsed.success) {
      const fields = z.flattenError(parsed.error).fieldErrors;
      setErrors({ brief: fields.campaignContext?.[0], brandId: fields.brandId?.[0] });
      if (!fields.campaignContext && !fields.brandId) {
        // Anything else is set by the app, not typed by the designer; say so rather than stall.
        toast.error("Grid couldn't be started", parsed.error.issues[0]?.message);
      }
      return;
    }
    try {
      const created = await createGrid.mutateAsync(input);
      // `start` tells the grid page to make the ideas straight away.
      router.push(`/grids/${created.id}?start=1`);
    } catch (error) {
      if (error instanceof ApiClientError && error.fields) {
        setErrors({
          brief: error.fields.campaignContext?.[0],
          brandId: error.fields.brandId?.[0],
        });
      }
      toast.error("Grid couldn't be started", error instanceof Error ? error.message : undefined);
    }
  }

  function addStarter(starter: string) {
    setBrief((current) => (current.trim() ? `${current.trimEnd()} ${starter}.` : `${starter}: `));
    setErrors((current) => ({ ...current, brief: undefined }));
  }

  return (
    <Form onSubmit={onSubmit} validationBehavior="aria" className="flex flex-col gap-6">
      <GridSteps current={0} />

      <Card>
        <CardBody className="flex flex-col gap-6 py-6">
          {brands.isPending ? (
            <Skeleton className="h-15 w-72" />
          ) : brands.isError ? (
            <p className="text-base text-danger">
              Brands couldn&rsquo;t load. Refresh the page to try again.
            </p>
          ) : brands.data.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-muted px-4 py-3">
              <p className="text-base text-ink-muted">Set up a brand first. It takes a minute.</p>
              <ButtonLink href="/brands/new" variant="primary" size="sm">
                New brand
              </ButtonLink>
            </div>
          ) : (
            !onlyBrand && (
              <Select
                label="Brand"
                placeholder="Choose a brand"
                selectedKey={brandId || null}
                onSelectionChange={(key) => {
                  setBrandId(String(key));
                  setLanguage(MIX);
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
            )
          )}

          {effectiveBrandId &&
            (brand.isError ? (
              <p className="text-base text-danger">
                This brand couldn&rsquo;t load. It may have been archived or deleted.
              </p>
            ) : !selected ? (
              <Skeleton className="h-10 w-full" />
            ) : !ready || !usesAi ? (
              <BrandReadiness
                brand={selected}
                assets={assets.data}
                providerConfigured={aiSettings.data?.providerConfigured}
              />
            ) : (
              <BrandLine name={selected.name} colors={selected.colors.map((c) => c.hex)} />
            ))}

          <div className="flex flex-col gap-3">
            <TextField
              label="What's this grid about?"
              multiline
              rows={5}
              maxLength={1000}
              value={brief}
              onChange={(value) => {
                setBrief(value);
                if (errors.brief) setErrors((current) => ({ ...current, brief: undefined }));
              }}
              placeholder="Diwali gift boxes, 20% off till 2 November. Warm and festive but not loud: think diyas, brass and handwritten notes. Feature the new saffron range."
              description="The occasion, offer, products and mood. Specific briefs get better ideas."
              isInvalid={Boolean(errors.brief)}
              errorMessage={errors.brief}
              isDisabled={!ready}
            />
            <ul className="flex flex-wrap gap-1.5" aria-label="Brief starters">
              {STARTERS.map((starter) => (
                <li key={starter}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => addStarter(starter)}
                    isDisabled={!ready}
                  >
                    {starter}
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
            <Segmented
              label="Posts"
              value={size}
              onChange={setSize}
              options={GRID_SIZES.map((value) => ({ value: String(value), label: value }))}
              isDisabled={!ready}
            />
            <Segmented
              label="Formats"
              value={formats}
              onChange={setFormats}
              options={[
                { value: "posts", label: "Posts only" },
                { value: MIXED, label: "With reels and carousels" },
              ]}
              isDisabled={!ready}
            />
          </div>

          <div className="flex flex-wrap gap-4">
            <Select
              label="Month"
              selectedKey={month}
              onSelectionChange={(key) => setMonth(String(key))}
              isDisabled={!ready}
              className="w-48"
            >
              {months.map((value) => (
                <SelectItem key={value} id={value}>
                  {formatMonth(value)}
                </SelectItem>
              ))}
            </Select>
            {languages.length > 1 && (
              <Select
                label="Language"
                selectedKey={language}
                onSelectionChange={(key) => setLanguage(key as ContentLanguage | typeof MIX)}
                isDisabled={!ready}
                className="w-48"
              >
                <SelectItem id={MIX}>Mix of the brand&rsquo;s languages</SelectItem>
                {languages.map((code) => (
                  <SelectItem key={code} id={code}>
                    {CONTENT_LANGUAGE_LABELS[code]}
                  </SelectItem>
                ))}
              </Select>
            )}
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="text-sm text-ink-subtle">
          {totalPosts(postMix(Number(size), formats === MIXED))} posts ·{" "}
          {usesAi ? "3 ideas to choose from" : "Template plans, no AI"}
        </p>
        <Button
          type="submit"
          variant="primary"
          isPending={createGrid.isPending}
          isDisabled={!ready}
        >
          <Sparkles aria-hidden />
          {usesAi ? "Generate ideas" : "Create from templates"}
        </Button>
      </div>
    </Form>
  );
}

/** The brand the ideas are for, with its colours, once it's ready. */
function BrandLine({ name, colors }: { name: string; colors: string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-base text-ink-muted">
      <span className="flex -space-x-1" aria-hidden>
        {colors.slice(0, 5).map((hex) => (
          <span
            key={hex}
            className="size-4 rounded-full border border-surface ring-1 ring-line"
            style={{ backgroundColor: hex }}
          />
        ))}
      </span>
      <span>
        Ideas for <span className="font-medium text-ink">{name}</span>, from its profile, logo and
        products.
      </span>
    </p>
  );
}
