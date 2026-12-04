"use client";

import { CircleAlert, History, RotateCcw, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import type { MemoryReport, MemoryReportItem } from "@/domain/memory";

/**
 * What a plan reuses from the brand's recent approved grids, what it avoids, and what it
 * repeats (Phase 3). Plain counts from post tags, assets and headlines.
 */
export function MemoryReportList({
  report,
  headingLevel = "h3",
}: {
  report: MemoryReport;
  headingLevel?: "h3" | "h4" | "h5";
}) {
  const sections: { key: string; title: string; icon: ReactNode; items: MemoryReportItem[] }[] = [
    {
      key: "reused",
      title: "Reused",
      icon: <RotateCcw className="size-4 text-ink-subtle" aria-hidden />,
      items: report.reused,
    },
    {
      key: "avoided",
      title: "Avoided",
      icon: <ShieldCheck className="size-4 text-success" aria-hidden />,
      items: report.avoided,
    },
    {
      key: "repeated",
      title: "Worth a look",
      icon: <CircleAlert className="size-4 text-warning" aria-hidden />,
      items: report.repeated,
    },
  ];
  const Heading = headingLevel;
  const shown = sections.filter((section) => section.items.length > 0);

  if (shown.length === 0) {
    return (
      <p className="text-base text-ink-muted">
        Nothing in this plan matches the recent approved grids, and nothing is repeated.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {shown.map((section) => (
        <section key={section.key} className="flex flex-col gap-1.5">
          <Heading className="flex items-center gap-1.5 text-sm font-medium text-ink">
            {section.icon}
            {section.title}
          </Heading>
          <ul className="flex flex-col gap-1.5">
            {section.items.map((item) => (
              <li key={`${item.label}-${item.detail}`} className="flex min-w-0 flex-col text-base">
                <span className="break-words text-ink">{item.label}</span>
                <span className="text-sm break-words text-ink-muted">{item.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const gridsText = (count: number) => `${count} recent approved ${count === 1 ? "grid" : "grids"}`;

/** One line for the direction cards, so plans can be compared at a glance. */
export function memorySummary(report: MemoryReport): string {
  const parts = [
    report.reused.length > 0 && `reuses ${report.reused.length}`,
    report.avoided.length > 0 && `avoids ${report.avoided.length}`,
    report.repeated.length > 0 && `${report.repeated.length} to check`,
  ].filter(Boolean);
  return parts.length > 0
    ? `Compared with ${gridsText(report.gridCount)}: ${parts.join(", ")}.`
    : `Compared with ${gridsText(report.gridCount)}.`;
}

/** The memory card on the grid page. */
export function MemoryReportCard({
  report,
  brandId,
}: {
  report: MemoryReport | null;
  brandId: string;
}) {
  return (
    <Card>
      <CardHeader className="items-center">
        <div className="flex flex-col gap-0.5">
          <CardTitle>Brand memory</CardTitle>
          <p className="text-sm text-ink-muted">
            {report && report.gridCount > 0
              ? `Compared with the brand's ${gridsText(report.gridCount)}.`
              : "Only approved grids are used as memory."}
          </p>
        </div>
        <ButtonLink href={`/brands/${brandId}/memory`} size="sm" variant="ghost">
          View memory
        </ButtonLink>
      </CardHeader>
      <CardBody>
        {report && report.gridCount > 0 ? (
          <MemoryReportList report={report} />
        ) : (
          <p className="flex items-start gap-3 text-base text-ink-muted">
            <History className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
            No approved grids for this brand yet. Once one is approved, new plans show what they
            reuse and avoid.
          </p>
        )}
      </CardBody>
    </Card>
  );
}
