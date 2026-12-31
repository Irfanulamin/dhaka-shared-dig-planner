"use client";
import { useId, useState } from "react";
import { fillOf, STAT_FILL, STAT_LABEL, type Stat } from "@/components/marks";
import { cn } from "@/lib/utils";

/** A ring with one piece for each status, and its names beside it. Pressing one opens its list. */
export function Donut({ parts, unit, onPick }: { parts: [Stat, number][]; unit: string; onPick: (stat: Stat) => void }) {
  const [on, setOn] = useState<Stat | null>(null);
  const stripes = useId();
  const total = parts.reduce((n, p) => n + p[1], 0);
  const pieces = parts.filter((p) => p[1] > 0);
  const gap = pieces.length > 1 ? 0.007 : 0;
  let from = 0;
  const hover = (s: Stat) => ({ onPointerEnter: () => setOn(s), onPointerLeave: () => setOn(null) });
  const now = parts.find((p) => p[0] === on);
  return (
    <div className="grid flex-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_auto] lg:max-xl:grid-cols-1">
      <div className="relative mx-auto w-full max-w-60">
        <svg viewBox="0 0 100 100" className="block w-full -rotate-90" role="img" aria-label={parts.map(([s, n]) => `${STAT_LABEL[s]} ${n}`).join(", ")}>
          <defs><pattern id={stripes} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="var(--page)" /><rect width="0.8" height="3" fill="var(--line-strong)" /></pattern></defs>
          {pieces.map(([s, n]) => {
            const share = n / total;
            const start = from;
            from += share;
            return <circle key={s} cx="50" cy="50" r="40" fill="none" pathLength="1" stroke={s === "in_review" ? `url(#${stripes})` : STAT_FILL[s]} strokeWidth={on === s ? 19 : 17} strokeDasharray={`${Math.max(0.002, share - gap)} 1`} strokeDashoffset={-(start + gap / 2)} opacity={on && on !== s ? 0.35 : 1}
              className="ring-in cursor-pointer transition-[opacity,stroke-width] duration-200 ease-out" onClick={() => onPick(s)} {...hover(s)} />;
          })}
        </svg>
        <p className="pointer-events-none absolute inset-0 grid place-content-center text-center"><span className="text-[2.125rem] leading-9 font-medium tracking-[-0.025em] tabular-nums">{now ? now[1] : total}</span><span className="mx-auto max-w-23 text-[0.8125rem] leading-[1.125rem] text-muted">{on ? STAT_LABEL[on] : unit}</span></p>
      </div>
      <div className="grid gap-0.5">
        {parts.map(([s, n]) => (
          <button key={s} type="button" onClick={() => onPick(s)} onFocus={() => setOn(s)} onBlur={() => setOn(null)} {...hover(s)} className={cn("flex min-h-9 items-center gap-2 rounded-[10px] px-2.5 text-left text-sm whitespace-nowrap transition-colors duration-150 pointer-coarse:min-h-11", on === s && "bg-soft")}>
            <span aria-hidden className={cn("size-3 shrink-0 rounded-[4px]", fillOf(s).className)} style={fillOf(s).style} />{STAT_LABEL[s]}<span className="ml-auto min-w-8 text-right font-medium tabular-nums">{n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
