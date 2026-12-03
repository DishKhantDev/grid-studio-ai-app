"use client";

import { RefreshCw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Form } from "react-aria-components";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { NumberField } from "@/components/ui/number-field";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  AI_FEATURE_LABELS,
  aiSettingsUpdateSchema,
  formatUsd,
  MAX_MONTHLY_CAP_USD,
  type AiSettings,
} from "@/domain/ai";
import { useIsAdmin } from "@/features/account/api";

import { useAiSettings, useUpdateAiSettings } from "../api";

const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

function nextMonthStart(isoDate: string): Date {
  const start = new Date(`${isoDate}T00:00:00Z`);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
}

/** This month's AI spend against the cap. Everyone sees it; only the admin changes the cap. */
export function AiUsageCard() {
  const { data, isPending, isError, refetch, isRefetching } = useAiSettings();
  const isAdmin = useIsAdmin();

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-1">
          <CardTitle>AI usage</CardTitle>
          <p className="text-sm text-ink-muted">
            Text AI for brand analysis, directions and grid plans.
          </p>
        </div>
        {data && (
          <Badge tone={data.providerConfigured ? "success" : "neutral"}>
            {data.providerConfigured ? "Gemini connected" : "Templates only"}
          </Badge>
        )}
      </CardHeader>
      <CardBody className="flex flex-col gap-6">
        {isPending ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Loading AI usage">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-1.5 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base text-danger">AI usage couldn&rsquo;t load.</p>
            <Button size="sm" onPress={() => refetch()} isPending={isRefetching}>
              <RefreshCw aria-hidden />
              Try again
            </Button>
          </div>
        ) : (
          <>
            {!data.providerConfigured && (
              <p className="rounded-md bg-surface-muted px-3 py-2.5 text-base text-ink-muted">
                {isAdmin
                  ? "No Gemini key is set on the server, so every brand uses templates. Add GOOGLE_GENERATIVE_AI_API_KEY to the server's environment to turn on AI."
                  : "AI isn't set up yet, so grids are planned from templates."}
              </p>
            )}
            <Spend settings={data} />
            {isAdmin ? (
              <CapForm key={data.monthlyCapUsd} current={data.monthlyCapUsd} />
            ) : (
              <p className="text-sm text-ink-subtle">The admin sets the monthly cap.</p>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}

function Spend({ settings }: { settings: AiSettings }) {
  const { monthToDateUsd: spent, monthlyCapUsd: cap } = settings;
  const ratio = cap > 0 ? spent / cap : 1;
  const resets = fullDate.format(nextMonthStart(settings.monthStart));
  const month = monthName.format(new Date(`${settings.monthStart}T00:00:00Z`));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-base text-ink">
            <span className="text-lg font-semibold tabular-nums">{formatUsd(spent)}</span>
            <span className="text-ink-muted">
              {" "}
              of {formatUsd(cap)} used in {month}
            </span>
          </p>
          <p className="text-sm text-ink-subtle">Resets on {resets}</p>
        </div>
        <ProgressBar
          aria-label={`${formatUsd(spent)} of ${formatUsd(cap)} used`}
          value={Math.min(100, ratio * 100)}
          tone={ratio >= 0.9 ? "danger" : "brand"}
        />
        {ratio >= 1 && (
          <p className="text-sm text-danger">
            The cap is reached. AI requests are paused until it resets; templates still work.
          </p>
        )}
      </div>

      <table className="w-full text-base">
        <caption className="sr-only">AI spend by feature this month</caption>
        <thead>
          <tr className="border-b border-line text-left text-sm text-ink-subtle">
            <th scope="col" className="py-2 font-medium">
              Feature
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Requests
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Cost
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {settings.byFeature.map((row) => (
            <tr key={row.feature}>
              <th scope="row" className="py-2 text-left font-normal text-ink">
                {AI_FEATURE_LABELS[row.feature]}
              </th>
              <td className="py-2 text-right text-ink-muted tabular-nums">{row.calls}</td>
              <td className="py-2 text-right text-ink-muted tabular-nums">
                {formatUsd(row.costUsd)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CapForm({ current }: { current: number }) {
  const update = useUpdateAiSettings();
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string>();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = aiSettingsUpdateSchema.safeParse({ monthlyCapUsd: value });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    try {
      await update.mutateAsync(parsed.data);
      toast.success("Monthly cap saved");
    } catch (cause) {
      toast.error("Cap couldn't be saved", cause instanceof Error ? cause.message : undefined);
    }
  }

  return (
    <Form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
      <NumberField
        label="Monthly cap (US$)"
        description="AI requests pause at this amount; templates still work. Set 0 to pause AI."
        value={value}
        onChange={(next) => {
          setValue(next);
          setError(undefined);
        }}
        minValue={0}
        maxValue={MAX_MONTHLY_CAP_USD}
        isInvalid={Boolean(error)}
        errorMessage={error}
        className="max-w-sm"
      />
      <Button type="submit" isPending={update.isPending} isDisabled={value === current}>
        Save cap
      </Button>
    </Form>
  );
}
