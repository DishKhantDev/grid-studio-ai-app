import { Steps, type Step } from "@/components/ui/steps";

const LABELS = ["Brief", "Ideas", "Grid"] as const;

/** The three steps of making a grid; everything before `current` (0-based) is done. */
export function GridSteps({ current }: { current: number }) {
  const steps: Step[] = LABELS.map((label, index) => ({
    label,
    state: index < current ? "done" : index === current ? "current" : "upcoming",
  }));
  return <Steps steps={steps} label="Grid steps" />;
}
