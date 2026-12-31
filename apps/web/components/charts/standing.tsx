"use client";
import type { Stat } from "@/components/marks";
import { fillOf, STAT_LABEL } from "@/components/marks";
import { cn } from "@/lib/utils";

const DARK: Stat[] = ["late", "restored", "closed"];

/** Blocks as wide as their numbers, from a draft to a closed road. */
export function Standing({ parts, onPick }: { parts: [Stat, number][]; onPick: (stat: Stat) => void }) {
  return (
    <div className="group flex min-h-52 flex-1 gap-1.5 max-sm:min-h-0 max-sm:flex-col">
      {parts.map(([s, n], i) => (
        <button key={s} type="button" onClick={() => onPick(s)} aria-label={`${STAT_LABEL[s]}: ${n}. Open the list`}
          className={cn("grow-x flex min-w-20 flex-[calc(var(--v)+1)_1_0] flex-col justify-between overflow-hidden rounded-[1.125rem] p-3.5 text-left transition-opacity duration-200 group-hover:opacity-50 hover:opacity-100! max-sm:min-h-13 max-sm:w-[min(100%,calc(38%+var(--v)*12%))] max-sm:flex-none max-sm:flex-row-reverse max-sm:items-center max-sm:justify-end max-sm:gap-3", DARK.includes(s) && "text-on-primary", fillOf(s).className)}
          style={{ "--v": n, "--i": i, ...fillOf(s).style } as React.CSSProperties}>
          <span className={cn("text-2xl leading-7 font-medium tabular-nums", s === "in_review" && "-mx-1 w-fit rounded-lg bg-surface px-1.5")}>{n}</span>
          <span className={cn("text-sm leading-[1.125rem] font-medium", s === "in_review" && "-mx-1 w-fit rounded-lg bg-surface px-1.5")}>{s === "restored" ? "Restored" : STAT_LABEL[s]}</span>
        </button>
      ))}
    </div>
  );
}
