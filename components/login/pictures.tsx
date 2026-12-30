"use client";
import { useRef, useState } from "react";
import { ROLE_ICON } from "@/components/panel/handoff";
import { CutTimeline } from "@/components/site/shared-cut";
import type { Role } from "@/lib/sample/data";
import roads from "@/lib/sample/roads.json";
import { cn } from "@/lib/utils";

export type PictureState = "idle" | "error" | "done";
type Props = { state: PictureState };

/** A: three cuts become one while the pointer is on the picture, and after signing in. */
function OneCut({ state }: Props) {
  const [near, setNear] = useState(false);
  return (
    <div className="relative grid flex-1 content-end p-5 pt-0 lg:p-10 lg:pb-16" onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}>
      <CutTimeline shared={near || state === "done"} wrong={state === "error"} className="text-on-primary [&_.bg-current]:opacity-90" />
    </div>
  );
}

/** B: Dhaka's own roads, drawn as lines. The ones near the pointer light up. */
const LINES = Object.entries(roads as unknown as Record<string, [number, number][]>).filter(([k]) => k !== "gulshan")
  .map(([key, line]) => ({ key, points: line.map(([lng, lat]) => [(lng - 90.33) * 7000, (23.84 - lat) * 7650] as const) }));
function Roads({ state }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [lit, setLit] = useState<string | null>("pragati");
  return (
    <svg ref={svg} viewBox="0 0 760 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The main roads of Dhaka" className="absolute inset-0 size-full"
      onPointerMove={(e) => {
        const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current?.getScreenCTM()?.inverse());
        let best = Infinity, key: string | null = null;
        for (const l of LINES) for (const [x, y] of l.points) { const d = Math.hypot(x - at.x, y - at.y); if (d < best) { best = d; key = l.key; } }
        setLit(key);
      }}>
      {LINES.map(({ key, points }) => {
        const d = `M${points.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}`;
        const on = state === "done" || state === "error" || lit === key;
        return <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} className="stroke-[oklch(0.42_0.01_110)]" strokeWidth="9" /><path d={d} pathLength="1" strokeWidth="9" strokeDasharray="1 1" className={cn("transition-[stroke-dashoffset,stroke] duration-700 ease-out", state === "error" ? "stroke-late" : "stroke-highlight")} style={{ strokeDashoffset: on ? 0 : 1.02 }} /></g>;
      })}
    </svg>
  );
}

/** C: one dig travels between the three sides. The pointer picks where it is. */
const STOPS: { role: Role; title: string; text: string }[] = [
  { role: "agency", title: "Agency", text: "plans the dig" }, { role: "ngo", title: "Community", text: "says what people need" }, { role: "city", title: "City", text: "decides" },
];
function Travel({ state }: Props) {
  const [at, setAt] = useState(0);
  const stop = state === "done" ? 2 : at;
  return (
    <div className="relative grid flex-1 content-end p-5 pt-0 lg:p-10 lg:pb-16">
      <ol className="relative grid">
        <span aria-hidden className="absolute top-8 bottom-8 left-6 w-1 -translate-x-1/2 lg:top-16 lg:bottom-16 lg:left-8 bg-[oklch(0.4_0.01_110)]" />
        <span aria-hidden className="absolute top-8 left-6 h-[calc(100%-4rem)] w-1 origin-top lg:top-16 lg:left-8 lg:h-[calc(100%-8rem)] -translate-x-1/2 bg-highlight transition-[scale] duration-700 ease-out" style={{ scale: `1 ${stop / 2}` }} />
        {STOPS.map((s, i) => {
          const Mark = ROLE_ICON[s.role];
          return (
            <li key={s.role} onPointerEnter={() => setAt(i)} className="relative flex h-16 items-center gap-4 lg:h-32 lg:gap-6">
              <span className={cn("grid size-12 shrink-0 lg:size-16 place-items-center rounded-full transition-colors duration-500", state === "error" && i === stop ? "bg-late text-on-primary" : i <= stop ? "bg-highlight text-foreground" : "bg-[oklch(0.4_0.01_110)]")}><Mark size={30} /></span>
              <span><span className="block font-semibold lg:text-2xl">{s.title}</span><span className="text-on-primary/80">{s.text}</span></span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export const PICTURES = { a: { name: "One cut", Picture: OneCut }, b: { name: "Dhaka's roads", Picture: Roads }, c: { name: "Three sides", Picture: Travel } };
export type PictureKey = keyof typeof PICTURES;
