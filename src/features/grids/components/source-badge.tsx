import { Badge } from "@/components/ui/badge";

/** Shows where an idea or plan came from, so templates are never mistaken for AI work. */
export function SourceBadge({ source }: { source: "ai" | "mock" }) {
  return source === "ai" ? <Badge tone="concept">AI concept</Badge> : <Badge>Template</Badge>;
}
