"use client";
import { fillOf, STAT_LABEL, type Stat } from "@/components/marks";
import { cn } from "@/lib/utils";

export type RankedRow = { key: string; name: string; parts: [Stat, number][] };

/** Lying bars, the longest first. Each one is split by status. */
export function Ranked({ rows, picked, onPick }: { rows: RankedRow[]; picked?: string; onPick: (key: string) => void }) {
  const size = (r: RankedRow) => r.parts.reduce((n, p) => n + p[1], 0);
  const top = Math.max(1, ...rows.map(size));
  return (
    <ul className="-mx-2 grid gap-1">
      {rows.map((r, i) => (
        <li key={r.key}>
          <button type="button" onClick={() => onPick(r.key)} aria-pressed={picked === undefined ? undefined : picked === r.key} title={r.parts.filter((p) => p[1]).map(([s, n]) => `${STAT_LABEL[s]} ${n}`).join(", ")}
            className={cn("grid min-h-10 w-full grid-cols-[minmax(6rem,30%)_minmax(0,1fr)_2rem] items-center gap-3 rounded-xl px-2 text-left text-sm font-medium transition-colors duration-150 pointer-coarse:min-h-11", picked === r.key ? "bg-mint" : "hover:bg-soft")}>
            <span className="truncate">{r.name}</span>
            <span className="grow-x flex h-5 gap-0.5" style={{ "--i": i } as React.CSSProperties}>{r.parts.map(([s, n]) => (n ? <span key={s} className={cn("h-full min-w-[3px] rounded-[5px]", fillOf(s).className)} style={{ width: `${(n / top) * 100}%`, ...fillOf(s).style }} /> : null))}</span>
            <span className="text-right tabular-nums">{size(r)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
