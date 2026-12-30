"use client";
import { PURPOSE_ICON } from "@/components/marks";
import type { Purpose } from "@/lib/core/types";
import { cn } from "@/lib/utils";

/** An example with invented digs. The months run from January to June, 181 days. */
export const SPAN = 181;
export const CREWS: { purpose: Purpose; name: string; start: number; days: number }[] = [
  { purpose: "water", name: "Water", start: 12, days: 28 }, { purpose: "gas", name: "Gas", start: 74, days: 24 }, { purpose: "internet", name: "Internet", start: 138, days: 14 },
];
export const HANDOVER = 2;
export const FROM = 74;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
export const APART = CREWS.reduce((n, c) => n + c.days, 0);
export const TOGETHER = Math.max(...CREWS.map((c) => c.days)) + HANDOVER * (CREWS.length - 1);

/** The road closure strip below the crews: three cuts, or one. */
export function CutTimeline({ shared, wrong, className }: { shared: boolean; wrong?: boolean; className?: string }) {
  const at = (i: number) => (shared ? FROM + i * HANDOVER : CREWS[i]!.start);
  return (
    <div className={className} role="img" aria-label={shared ? `One shared cut, the road is closed for ${TOGETHER} days` : `Three separate cuts, the road is closed for ${APART} days`}>
      <div className="grid gap-2">
        {CREWS.map((c, i) => {
          const Mark = PURPOSE_ICON[c.purpose];
          return (
            <div key={c.name} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 text-sm">
              <span className="flex items-center gap-2"><Mark size={18} />{c.name}</span>
              <span className="relative h-7"><span className="absolute inset-y-0 w-full transition-[translate] duration-900 ease-out" style={{ translate: `${(at(i) / SPAN) * 100}% 0`, transitionDelay: `${i * 60}ms` }}><span className="absolute inset-y-0 left-0 rounded-sm bg-current" style={{ width: `${(c.days / SPAN) * 100}%` }} /></span></span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 text-sm">
        <span className="font-semibold">The road</span>
        <span className="relative h-14 overflow-hidden rounded-md bg-[#1b4332]">
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-[repeating-linear-gradient(90deg,var(--on-primary)_0_18px,transparent_18px_32px)]" />
          {CREWS.map((c, i) => (
            <span key={c.name} className="absolute inset-y-0 w-full transition-[translate] duration-900 ease-out" style={{ translate: `${(at(i) / SPAN) * 100}% 0`, transitionDelay: `${i * 60}ms` }}>
              <span className={cn("absolute inset-y-0 left-0 transition-colors duration-300", wrong ? "bg-late" : "bg-highlight")} style={{ width: `${((shared ? TOGETHER - i * HANDOVER : c.days) / SPAN) * 100}%` }} />
            </span>
          ))}
        </span>
      </div>
      <div className="mt-1.5 ml-27 grid grid-cols-6 text-xs opacity-75">{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
    </div>
  );
}
