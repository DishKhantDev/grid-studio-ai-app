"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Form } from "react-aria-components";
import { z } from "zod";

import { Button, ButtonLink } from "@/components/ui/button";
import { FormSection } from "@/components/ui/form-section";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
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
import { ApiClientError } from "@/lib/api/client";

import { useCreateBrand, useUpdateBrand } from "../api";
import { ColorRows, newColorRow, type ColorRow } from "./color-rows";
import { HeadlineFontSelect } from "./headline-font-select";
import { LogoPositionPicker } from "./logo-position-picker";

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
  Record<TextKey | "colors" | "contentLanguages" | "logoPlacement" | "headlineFontId", string>
>;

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

/** Create or edit a brand profile. Required fields first, then recommended and optional. */
export function BrandForm({ brand }: BrandFormProps) {
  const router = useRouter();
  const isEdit = Boolean(brand);
  const [state, setState] = useState<FormState>(() => initialState(brand));
  const [errors, setErrors] = useState<FieldErrors>({});
  const createBrand = useCreateBrand();
  const updateBrand = useUpdateBrand(brand?.id ?? "");
  const isPending = createBrand.isPending || updateBrand.isPending;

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
        toast.success("Brand created", "Next, upload its logo and product images.");
        router.push(`/brands/${created.id}/assets`);
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.fields) setErrors(firstErrors(error.fields));
      toast.error(
        isEdit ? "Brand couldn't be saved" : "Brand couldn't be created",
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  return (
    <Form onSubmit={onSubmit} validationBehavior="aria" className="flex flex-col gap-6">
      <FormSection title="Basics" description="Required. The AI uses these in every plan.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Brand name" isRequired maxLength={80} {...textProps("name")} />
          <TextField
            label="Industry or category"
            isRequired
            maxLength={80}
            placeholder="Food and beverage"
            {...textProps("industry")}
          />
        </div>
        <TextField
          label="Short description"
          isRequired
          multiline
          rows={3}
          maxLength={300}
          description="One or two sentences on what the brand does."
          {...textProps("description")}
        />
      </FormSection>

      <FormSection
        title="Colours"
        description="Enter exact values from the brand guidelines. Primary and secondary are required. The AI never changes these."
      >
        <ColorRows
          rows={state.colors}
          onChange={(rows) => set("colors", rows)}
          errorMessage={errors.colors}
        />
      </FormSection>

      <FormSection
        title="Audience and voice"
        description="Recommended. Better input gives better plans."
      >
        <TextField
          label="Products and services"
          optional
          multiline
          rows={2}
          {...textProps("productsAndServices")}
        />
        <TextField label="Target audience" optional multiline rows={2} {...textProps("audience")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Brand personality"
            optional
            placeholder="Warm, honest, rooted in tradition"
            {...textProps("personality")}
          />
          <TextField
            label="Preferred tone"
            optional
            placeholder="Friendly and practical"
            {...textProps("tone")}
          />
        </div>
        <TextField
          label="Typography preferences"
          optional
          placeholder="Rounded sans for headlines, no script fonts"
          {...textProps("typographyNotes")}
        />
      </FormSection>

      <FormSection title="Links and references" description="Optional.">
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
            label="Instagram handle"
            optional
            placeholder="@brand"
            autoComplete="off"
            {...textProps("instagramHandle")}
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
          label="Previous campaign notes"
          optional
          multiline
          rows={2}
          {...textProps("campaignNotes")}
        />
      </FormSection>

      <FormSection
        title="Content languages"
        description="Each post uses one of these. The app's screens stay in English."
      >
        <CheckboxGroup
          label="Languages"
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
      </FormSection>

      <FormSection
        title="Logo on posts"
        description="Default size, position and logo version. Designers can change it on any tile."
      >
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
      </FormSection>

      {brand && (
        <FormSection
          title="Text on posts"
          description="Headlines on posts and exports use this font. Letters it doesn't have, such as Gujarati or Hindi, use Noto Sans."
        >
          <HeadlineFontSelect
            brandId={brand.id}
            value={state.headlineFontId}
            onChange={(id) => set("headlineFontId", id)}
            errorMessage={errors.headlineFontId}
          />
        </FormSection>
      )}

      <FormSection
        title="AI"
        description="Some clients don't allow their files to be sent to an AI service."
      >
        <Switch isSelected={state.aiEnabled} onChange={(value) => set("aiEnabled", value)}>
          Use AI for this brand
        </Switch>
        <p className="text-sm text-ink-subtle">
          {state.aiEnabled
            ? "Brand details and assets are sent to the AI service when you generate plans."
            : "Nothing is sent to an AI service. Grids start from templates you fill in."}
        </p>
      </FormSection>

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
