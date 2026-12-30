import { cn } from "@/lib/utils";

/** The tick is written like with a pen, from the top left end. */
export function Tick({ on, wait = 0, className }: { on: boolean; wait?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden data-on={on} className={cn("tick size-4", className)} style={{ "--tick-wait": `${wait}s` } as React.CSSProperties}>
      <path d="M4 12l5 5L20 6" pathLength="1" />
    </svg>
  );
}
