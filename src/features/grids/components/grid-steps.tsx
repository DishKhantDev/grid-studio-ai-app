import { Steps, type Step } from "@/components/ui/steps";

const LABELS = ["Brand", "Assets", "Content plan", "Directions", "Grid"] as const;

/** The five steps of planning a grid; everything before `current` (0-based) is done. */
export function GridSteps({ current }: { current: number }) {
  const steps: Step[] = LABELS.map((label, index) => ({
    label,
    state: index < current ? "done" : index === current ? "current" : "upcoming",
  }));
  return <Steps steps={steps} label="Grid planning steps" />;
}
