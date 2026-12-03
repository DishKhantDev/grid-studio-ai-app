import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type Step = { label: string; state: "done" | "current" | "upcoming" };

/** Where the user is in a multi-step flow. Read-only: each screen has its own way back. */
export function Steps({ steps, label }: { steps: Step[]; label: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
        {steps.map((step, index) => (
          <li
            key={step.label}
            aria-current={step.state === "current" ? "step" : undefined}
            className="flex items-center gap-2"
          >
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums",
                step.state === "done" && "bg-brand-soft text-brand",
                step.state === "current" && "bg-brand text-ink-inverse",
                step.state === "upcoming" && "border border-line-strong text-ink-subtle",
              )}
              aria-hidden
            >
              {step.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
            </span>
            <span
              className={cn(
                "text-sm",
                step.state === "current" ? "font-medium text-ink" : "text-ink-muted",
              )}
            >
              {step.label}
              {step.state === "done" && <span className="sr-only"> (done)</span>}
            </span>
            {index < steps.length - 1 && (
              <span className="mx-1 h-px w-5 bg-line-strong" aria-hidden />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
