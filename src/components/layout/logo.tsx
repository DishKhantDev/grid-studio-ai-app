import { cn } from "@/lib/cn";

/** Wordmark: a 3×3 feed grid with one tile picked out, the product in one shape. */
export function Logo({ className }: { className?: string }) {
  const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ row, col })));
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 22 22" className="size-5.5 shrink-0" aria-hidden>
        {cells.map(({ row, col }) => (
          <rect
            key={`${row}-${col}`}
            x={col * 7.5}
            y={row * 7.5}
            width="6.5"
            height="6.5"
            rx="1.5"
            className={row === 0 && col === 0 ? "fill-brand" : "fill-line-strong"}
          />
        ))}
      </svg>
      <span className="font-display text-2xl leading-none text-ink">Grid Studio</span>
    </span>
  );
}
