"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type Flow = { from: string; to: string; value: number };
const H = 340;
const GAP = 10;

function stack(names: string[], sums: Map<string, number>, total: number) {
  const room = H - GAP * (names.length - 1);
  let y = 0;
  return new Map(names.map((n) => {
    const h = (sums.get(n)! / total) * room;
    const at = { y, h, used: 0 };
    y += h + GAP;
    return [n, at] as const;
  }));
}

/** Waves from the names on the left to the names on the right. Pressing one opens its list. */
export function FlowMap({ flows, onPick }: { flows: Flow[]; onPick: (flow: Partial<Flow>) => void }) {
  const [on, setOn] = useState<Partial<Flow> | null>(null);
  const sum = (key: "from" | "to") => {
    const sums = new Map<string, number>();
    flows.forEach((f) => sums.set(f[key], (sums.get(f[key]) ?? 0) + f.value));
    return sums;
  };
  const [left, right] = [sum("from"), sum("to")];
  const total = flows.reduce((n, f) => n + f.value, 0) || 1;
  const order = (m: Map<string, number>) => [...m.keys()].sort((a, b) => m.get(b)! - m.get(a)!);
  const [names, ends] = [order(left), order(right)];
  const [L, R] = [stack(names, left, total), stack(ends, right, total)];
  const lit = (f: Flow) => !on || ((on.from === undefined || on.from === f.from) && (on.to === undefined || on.to === f.to));
  const waves = names.flatMap((n) => ends.flatMap((e) => {
    const f = flows.find((x) => x.from === n && x.to === e);
    if (!f) return [];
    const [a, b] = [L.get(n)!, R.get(e)!];
    const [ha, hb] = [(f.value / left.get(n)!) * a.h, (f.value / right.get(e)!) * b.h];
    const [ya, yb] = [a.y + a.used, b.y + b.used];
    a.used += ha;
    b.used += hb;
    return [{ f, d: `M0 ${ya}C45 ${ya} 55 ${yb} 100 ${yb}V${yb + hb}C55 ${yb + hb} 45 ${ya + ha} 0 ${ya + ha}Z` }];
  }));
  const side = (list: string[], at: typeof L, sums: Map<string, number>, key: "from" | "to") => (
    <div className="relative" style={{ height: H }}>
      {list.map((n) => (
        <button key={n} type="button" onClick={() => onPick({ [key]: n })} onPointerEnter={() => setOn({ [key]: n })} onPointerLeave={() => setOn(null)} onFocus={() => setOn({ [key]: n })} onBlur={() => setOn(null)}
          className={cn("absolute inset-x-0 flex min-h-6 -translate-y-1/2 items-center gap-1.5 rounded-sm px-1 text-[0.8125rem] transition-colors hover:bg-soft", key === "from" ? "justify-end text-right" : "text-left")} style={{ top: at.get(n)!.y + at.get(n)!.h / 2 }}>
          <span className={cn("truncate", key === "to" && "order-2")}>{n}</span><span className="font-semibold tabular-nums">{sums.get(n)}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)_7rem] gap-1.5 sm:grid-cols-[11rem_minmax(0,1fr)_10rem]">
      {side(names, L, left, "from")}
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="w-full" style={{ height: H }} role="img" aria-label={flows.map((f) => `${f.from} to ${f.to}: ${f.value}`).join(", ")}>
        {waves.map(({ f, d }) => (
          <path key={`${f.from}-${f.to}`} d={d} onClick={() => onPick(f)} onPointerEnter={() => setOn(f)} onPointerLeave={() => setOn(null)}
            className={cn("cursor-pointer transition-[fill,opacity] duration-200", on && lit(f) ? "fill-foreground opacity-90" : on ? "fill-line-strong opacity-15" : "fill-line-strong opacity-45")}><title>{`${f.from} to ${f.to}: ${f.value}`}</title></path>
        ))}
      </svg>
      {side(ends, R, right, "to")}
    </div>
  );
}
