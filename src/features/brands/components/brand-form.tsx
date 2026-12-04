"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { z } from "zod";

import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { Disclosure } from "@/components/ui/disclosure";
import { NumberField } from "@/components/ui/number-field";
import { Select, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { brandInputSchema, type BrandDetail, type BrandInput } from "@/domain/brands";
import {
  CONTENT_LANGUAGE_LABELS,
  CONTENT_LANGUAGES,
  DEFAULT_LOGO_PLACEMENT,
  LOGO_VARIANT_LABELS,
  LOGO_VARIANTS,
  type ContentLanguage,
  type LogoPlacement,
  type LogoVariant,
} from "@/domain/constants";
import { uploadAssetFile } from "@/features/assets/api";
import { ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";

import { useCreateBrand, useUpdateBrand } from "../api";
import { ColorRows, newColorRow, type ColorRow } from "./color-rows";
import { HeadlineFontSelect } from "./headline-font-select";
import { LogoField } from "./logo-field";
import { LogoPositionPicker } from "./logo-position-picker";
import { QuickColors } from "./quick-colors";

type TextKey =
  | "name"
  | "industry"
  | "description"
  | "productsAndServices"
  | "audience"
  | "personality"
  | "tone"
  | "website"
  | "instagramHandle"
  | "typographyNotes"
  | "inspirationLinks"
  | "campaignNotes";

type FormState = Record<TextKey, string> & {
  contentLanguages: ContentLanguage[];
  logoPlacement: LogoPlacement;
  headlineFontId: string | null;
  aiEnabled: boolean;
  colors: ColorRow[];
};

type FieldErrors = Partial<
  Record<
    TextKey | "colors" | "contentLanguages" | "logoPlacement" | "headlineFontId" | "logo",
    string
  >
>;

/** Optional fields kept under "More details", so the first screen stays short. */
const DETAIL_KEYS = [
  "industry",
  "productsAndServices",
  "audience",
  "personality",
  "tone",
  "website",
  "instagramHandle",
  "typographyNotes",
  "inspirationLinks",
  "campaignNotes",
] as const satisfies TextKey[];

/** Opens "More details" when a field inside it needs fixing, so the error is never hidden. */
function hasDetailErrors(errors: FieldErrors): boolean {
  return [...DETAIL_KEYS, "logoPlacement", "headlineFontId"].some(
    (key) => errors[key as keyof FieldErrors],
  );
}

function initialState(brand?: BrandDetail): FormState {
  const text = (value: string | null | undefined) => value ?? "";
  return {
    name: text(brand?.name),
    industry: text(brand?.industry),
    description: text(brand?.description),
    productsAndServices: text(brand?.productsAndServices),
    audience: text(brand?.audience),
    personality: text(brand?.personality),
    tone: text(brand?.tone),
    website: text(brand?.website),
    instagramHandle: text(brand?.instagramHandle),
    typographyNotes: text(brand?.typographyNotes),
    inspirationLinks: text(brand?.inspirationLinks),
    campaignNotes: text(brand?.campaignNotes),
    contentLanguages: brand?.contentLanguages ?? ["en"],
    logoPlacement: brand?.logoPlacement ?? DEFAULT_LOGO_PLACEMENT,
    headlineFontId: brand?.headlineFont?.id ?? null,
    aiEnabled: brand?.aiEnabled ?? true,
    colors: brand
      ? brand.colors.map((c) => ({ key: c.id, role: c.role, name: c.name ?? "", hex: c.hex }))
      : [newColorRow("primary"), newColorRow("secondary")],
  };
}

function toInput(state: FormState): BrandInput {
  const { colors, ...rest } = state;
  return {
    ...rest,
    colors: colors.map(({ role, name, hex }) => ({ role, name, hex })),
  };
}

/** First message per top-level field, from either Zod (client) or the API (server). */
function firstErrors(fields: Record<string, string[] | undefined>): FieldErrors {
  const errors: FieldErrors = {};
  for (const [key, messages] of Object.entries(fields)) {
    const top = key.split(".")[0] as keyof FieldErrors;
    if (messages?.[0] && !errors[top]) errors[top] = messages[0];
  }
  return errors;
}

type BrandFormProps = { brand?: BrandDetail };

/**
 * Create or edit a brand. The essentials fit on one card: logo, name, what it does, two
 * colours and languages. Everything else is optional and folded away under "More details".
 */
export function BrandForm({ brand }: BrandFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEdit = Boolean(brand);
  const [state, setState] = useState<FormState>(() => initialState(brand));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const createBrand = useCreateBrand();
  const updateBrand = useUpdateBrand(brand?.id ?? "");
  const isPending = createBrand.isPending || updateBrand.isPending || uploadingLogo;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    if (errors[key as keyof FieldErrors]) {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const textProps = (key: TextKey) => ({
    name: key,
    value: state[key],
    onChange: (value: string) => set(key, value),
    isInvalid: Boolean(errors[key]),
    errorMessage: errors[key],
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = toInput(state);
    const parsed = brandInputSchema.safeParse(input);
    if (!parsed.success) {
      const flat = z.flattenError(parsed.error);
      setErrors({
        ...firstErrors(flat.fieldErrors),
        ...(flat.formErrors[0] ? { colors: flat.formErrors[0] } : {}),
      });
      toast.error("Some fields need attention", "Check the highlighted fields and try again.");
      return;
    }

    try {
      if (brand) {
        await updateBrand.mutateAsync(input);
        toast.success("Brand saved");
        router.push(`/brands/${brand.id}`);
      } else {
        const created = await createBrand.mutateAsync(input);
        if (!logo) {
          toast.success("Brand created", "Add its logo to start making grids.");
          router.push(`/brands/${created.id}/assets`);
          return;
        }
        setUploadingLogo(true);
        try {
          await uploadAssetFile(created.id, logo, { kind: "logo", logoVariant: "primary" });
          await queryClient.invalidateQueries({ queryKey: queryKeys.brands.all });
          // No toast: the brief page says the brand is ready, and a toast would sit on its button.
          router.push(`/grids/new?brand=${created.id}`);
        } catch (error) {
          // The brand exists; only the logo is missing. Send them where they can add it.
          toast.error(
            "Brand created, but the logo didn't upload",
            error instanceof Error ? error.message : "Add it on the next page.",
          );
          router.push(`/brands/${created.id}/assets`);
        } finally {
          setUploadingLogo(false);
        }
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.fields) setErrors(firstErrors(error.fields));
      toast.error(
        isEdit ? "Brand couldn't be saved" : "Brand couldn't be created",
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  const filledDetails = DETAIL_KEYS.filter((key) => state[key].trim() !== "").length;

  return (
    <Form onSubmit={onSubmit} validationBehavior="aria" className="flex flex-col gap-4">
      <Card>
        <CardBody className="flex flex-col gap-6 py-6">
          <div className="flex flex-col gap-6 sm:flex-row">
            {!isEdit && (
              <LogoField
                file={logo}
                onChange={(file) => {
                  setLogo(file);
                  setErrors((current) => ({ ...current, logo: undefined }));
                }}
                errorMessage={errors.logo}
                onError={(message) => setErrors((current) => ({ ...current, logo: message }))}
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <TextField
                label="Brand name"
                isRequired
                maxLength={80}
                autoFocus={!isEdit}
                {...textProps("name")}
              />
              <TextField
                label="What does the brand do?"
                isRequired
                multiline
                rows={3}
                maxLength={300}
                placeholder="Handmade organic soaps for young families in Ahmedabad"
                description="One or two sentences. The AI builds every idea on this."
                {...textProps("description")}
              />
            </div>
          </div>

          <QuickColors
            rows={state.colors}
            onChange={(rows) => set("colors", rows)}
            errorMessage={errors.colors}
          />

          <CheckboxGroup
            label="Post languages"
            orientation="horizontal"
            value={state.contentLanguages}
            onChange={(values) => set("contentLanguages", values as ContentLanguage[])}
            isInvalid={Boolean(errors.contentLanguages)}
            errorMessage={errors.contentLanguages}
          >
            {CONTENT_LANGUAGES.map((code) => (
              <Checkbox key={code} value={code}>
                {CONTENT_LANGUAGE_LABELS[code]}
              </Checkbox>
            ))}
          </CheckboxGroup>
        </CardBody>
      </Card>

      <Disclosure
        title="More details"
        description={
          filledDetails > 0
            ? `Optional · ${filledDetails} filled in`
            : "Optional. Audience, tone, links, more colours and logo position sharpen the ideas."
        }
        defaultExpanded={isEdit || hasDetailErrors(errors)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Industry or category"
            optional
            maxLength={80}
            placeholder="Food and beverage"
            {...textProps("industry")}
          />
          <TextField
            label="Instagram handle"
            optional
            placeholder="@brand"
            autoComplete="off"
            {...textProps("instagramHandle")}
          />
        </div>
        <TextField
          label="Products and services"
          optional
          multiline
          rows={2}
          {...textProps("productsAndServices")}
        />
        <TextField label="Who it's for" optional multiline rows={2} {...textProps("audience")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Personality"
            optional
            placeholder="Warm, honest, rooted in tradition"
            {...textProps("personality")}
          />
          <TextField
            label="Tone of voice"
            optional
            placeholder="Friendly and practical"
            {...textProps("tone")}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Website"
            optional
            type="url"
            inputMode="url"
            placeholder="brand.com"
            {...textProps("website")}
          />
          <TextField
            label="Typography preferences"
            optional
            placeholder="Rounded sans, no script fonts"
            {...textProps("typographyNotes")}
          />
        </div>
        <TextField
          label="Competitors and inspiration"
          optional
          multiline
          rows={2}
          description="Links or names, one per line."
          {...textProps("inspirationLinks")}
        />
        <TextField
          label="Past campaign notes"
          optional
          multiline
          rows={2}
          {...textProps("campaignNotes")}
        />

        <div className="flex flex-col gap-2">
          <h3 className="text-base font-medium text-ink">All colours</h3>
          <p className="text-sm text-ink-muted">
            Add accents, neutrals and colours to avoid. The AI never changes these values.
          </p>
          <ColorRows rows={state.colors} onChange={(rows) => set("colors", rows)} />
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-base font-medium text-ink">Logo on posts</h3>
          <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
            <LogoPositionPicker
              value={state.logoPlacement.position}
              onChange={(position) => set("logoPlacement", { ...state.logoPlacement, position })}
            />
            <div className="flex flex-col gap-4">
              <NumberField
                label="Size (% of post width)"
                minValue={5}
                maxValue={40}
                value={state.logoPlacement.sizePercent}
                onChange={(sizePercent) =>
                  set("logoPlacement", {
                    ...state.logoPlacement,
                    sizePercent: Number.isNaN(sizePercent) ? 5 : sizePercent,
                  })
                }
              />
              <Select
                label="Logo version"
                selectedKey={state.logoPlacement.variant}
                onSelectionChange={(key) =>
                  set("logoPlacement", { ...state.logoPlacement, variant: key as LogoVariant })
                }
                className="w-52"
              >
                {LOGO_VARIANTS.map((variant) => (
                  <SelectItem key={variant} id={variant}>
                    {LOGO_VARIANT_LABELS[variant]}
                  </SelectItem>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {brand && (
          <div className="flex flex-col gap-2">
            <h3 className="text-base font-medium text-ink">Headline font</h3>
            <HeadlineFontSelect
              brandId={brand.id}
              value={state.headlineFontId}
              onChange={(id) => set("headlineFontId", id)}
              errorMessage={errors.headlineFontId}
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Switch isSelected={state.aiEnabled} onChange={(value) => set("aiEnabled", value)}>
            Use AI for this brand
          </Switch>
          <p className="text-sm text-ink-subtle">
            {state.aiEnabled
              ? "Brand details and assets are sent to the AI service to make ideas and images."
              : "Nothing is sent to an AI service. Grids start from templates you fill in."}
          </p>
        </div>
      </Disclosure>

      <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 border-t border-line bg-canvas/95 px-1 py-4 backdrop-blur-sm">
        <ButtonLink href={brand ? `/brands/${brand.id}` : "/brands"} variant="ghost">
          Cancel
        </ButtonLink>
        <Button type="submit" variant="primary" isPending={isPending}>
          {isEdit ? "Save brand" : "Create brand"}
        </Button>
      </div>
    </Form>
  );
}
