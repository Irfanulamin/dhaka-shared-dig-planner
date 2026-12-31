"use client";
import type { Icon } from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { useGlide } from "@/lib/use-glide";
import { cn } from "@/lib/utils";

export type Choice = { key: string; name: string; icon?: Icon; mark?: ReactNode };
export type Cell = { row: string; col: string; value: number };
const ROW = "2.75rem";

/** A number that counts to its new value. */
const Count = ({ n }: { n: number }) => <>{Math.round(useGlide([n], 600)[0]!)}</>;

/**
 * One question at a time: who has the most of this? The choices stand on the left, the places on the right.
 * Another choice never swaps the picture. The same bars grow or shrink, and the places slide to their new rank.
 */
export function ShareBars({ rows, choices, cells, most, onPick }: { rows: { key: string; name: string }[]; choices: Choice[]; cells: Cell[]; /** The most choices this ever shows, so its height stays the same. */ most: number; onPick: (row: string, choice: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const value = (row: string, col: string) => cells.find((c) => c.row === row && c.col === col)?.value ?? 0;
  const sum = (own: Cell[]) => own.reduce((a, c) => a + c.value, 0);
  const totals = new Map(choices.map((c) => [c.key, sum(cells.filter((o) => o.col === c.key))]));
  const biggest = [...choices].sort((a, b) => totals.get(b.key)! - totals.get(a.key)!)[0]?.key;
  const chosen = choices.some((c) => c.key === picked) ? picked! : biggest;
  if (!chosen) return <p className="m-auto py-10 text-center text-muted">No roadworks here yet.</p>;
  const all = totals.get(chosen)!, at = choices.findIndex((c) => c.key === chosen);
  const ranked = [...rows].sort((a, b) => value(b.key, chosen) - value(a.key, chosen) || rows.indexOf(a) - rows.indexOf(b));
  const top = Math.max(1, value(ranked[0]?.key ?? "", chosen));
  return (
    <div className="grid gap-x-8 gap-y-4 md:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="max-md:scroll-thin max-md:-mx-4 max-md:overflow-x-auto max-md:overflow-y-hidden max-md:px-4 max-md:[overscroll-behavior-x:contain] md:border-r md:pr-5" style={{ "--row": ROW, "--most": most } as React.CSSProperties}>
        {/* The words change with a short fade, while the green stays and glides. */}
        <div role="radiogroup" aria-label="What to compare" className="relative isolate flex gap-1 md:block md:min-h-[calc(var(--row)*var(--most))]">
          <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-(--row) rounded-lg bg-tint transition-[translate] duration-500 ease-out max-md:hidden" style={{ translate: `0 ${at * 100}%` }} />
          {choices.map((c) => (
            <button key={c.key} type="button" role="radio" aria-checked={c.key === chosen} onClick={() => setPicked(c.key)} className={cn("flex h-(--row) w-full shrink-0 animate-[fade-in_0.45s_var(--ease-out)] items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors duration-150 max-md:w-auto max-md:rounded-full", c.key === chosen ? "font-medium max-md:bg-tint" : "text-muted hover:text-foreground max-md:bg-soft")}>
              {c.mark ?? (c.icon ? <c.icon size={18} aria-hidden className="shrink-0" /> : null)}<span className="min-w-0 flex-1 truncate">{c.name}</span><span className="tabular-nums">{totals.get(c.key)}</span>
            </button>
          ))}
        </div>
      </div>
      <ol className="relative min-w-0" style={{ height: `calc(${ROW} * ${rows.length})` }}>
        {rows.map((r) => {
          const n = value(r.key, chosen), rank = ranked.indexOf(r), own = sum(cells.filter((c) => c.row === r.key));
          return (
            <li key={r.key} className="absolute inset-x-0 top-0 transition-[translate] duration-700 ease-out" style={{ translate: `0 calc(${ROW} * ${rank})` }}>
              <button type="button" disabled={!n} onClick={() => onPick(r.key, chosen)} aria-label={`${rank + 1}. ${r.name}: ${n} of ${all}. Open the list`} className="group grid h-11 w-full grid-cols-[6.5rem_minmax(0,1fr)_2.25rem] items-center gap-3 rounded-lg px-1 text-left text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)_2.25rem_7.5rem]">
                <span className="truncate font-medium">{r.name}</span>
                <span className="h-6 overflow-hidden rounded-md bg-soft"><span className={cn("block h-full rounded-md transition-[width,background-color] duration-700 ease-out", rank || !n ? "bg-sage group-hover:bg-brand" : "bg-brand group-hover:bg-brand-hover")} style={{ width: `${(n / top) * 100}%` }} /></span>
                <span className="text-right font-semibold tabular-nums"><Count n={n} /></span>
                <span className="text-right text-muted tabular-nums max-sm:hidden"><Count n={own ? Math.round((n / own) * 100) : 0} />% of its work</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
