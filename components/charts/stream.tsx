"use client";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type StreamStep = { name: string; value: number; href: string };
const W = 1000;
const H = 220;

/** A funnel: the band is as tall as the number, and thin lines flow through it from left to right. */
export function Stream({ steps, label }: { steps: StreamStep[]; label: string }) {
  const [on, setOn] = useState<number | null>(null);
  const top = Math.max(1, ...steps.map((s) => s.value));
  const col = W / steps.length;
  const half = steps.map((s) => Math.max(3, (s.value / top) * (H / 2 - 8)));
  /** A line at `share` of the band's half height, from -1 at the top to 1 at the bottom. */
  const edge = (share: number) => half.map((h, i) => {
    const y = H / 2 + h * share;
    const x = i * col;
    const next = half[i + 1];
    const flat = `${i === 0 ? "M0" : "L" + x} ${y} L${x + col * 0.55} ${y}`;
    if (next === undefined) return `${flat} L${W} ${y}`;
    const y2 = H / 2 + next * share;
    return `${flat} C${x + col * 0.8} ${y} ${x + col * 0.75} ${y2} ${x + col} ${y2}`;
  }).join(" ");
  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${label}: ${steps.map((s) => `${s.name} ${s.value}`).join(", ")}`} className="block h-44 w-full sm:h-60">
          <defs>
            <linearGradient id="stream" x1="0" x2="1"><stop offset="0" stopColor="var(--foreground)" /><stop offset="1" stopColor="oklch(0.42 0.012 115)" /></linearGradient>
            <clipPath id="stream-shape">{[-1, 1].map((side) => <path key={side} d={`${edge(side)} L${W} ${H / 2} L0 ${H / 2} Z`} />)}</clipPath>
          </defs>
          <g clipPath="url(#stream-shape)">
            <rect width={W} height={H} fill="url(#stream)" />
            {on !== null ? <rect x={on * col} width={col} height={H} className="fill-highlight/25" /> : null}
          </g>
          {[-0.72, -0.36, 0, 0.36, 0.72].map((share, i) => (
            <path key={share} d={edge(share)} fill="none" className="stroke-highlight" strokeWidth="1.5" strokeOpacity="0.75" strokeDasharray="14 34" vectorEffect="non-scaling-stroke" style={{ animation: `flow ${2.6 + i * 0.35}s linear infinite` }} />
          ))}
        </svg>
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => <Link key={s.name} href={s.href} aria-label={`${s.name}: ${s.value}. Open the list`} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} />)}
        </div>
      </div>
      <div className="grid border-t" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => <Link key={s.name} href={s.href} tabIndex={-1} className={cn("min-w-0 border-l px-2 py-2.5 transition-colors first:border-l-0 sm:px-4", on === i && "bg-soft")}><span className="block text-xl font-semibold tabular-nums sm:text-2xl">{s.value}</span><span className="block truncate text-xs text-muted sm:text-sm">{s.name}</span></Link>)}
      </div>
    </div>
  );
}
