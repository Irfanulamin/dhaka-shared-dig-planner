"use client";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { PURPOSE_LABEL } from "@/lib/labels";

/** Pipes at their usual order of depth. The pointer works like a torch and lights up the nearest one. */
const PIPES = [
  { key: "internet", y: 330, r: 6 }, { key: "power", y: 392, r: 10 }, { key: "gas", y: 468, r: 14 }, { key: "water", y: 566, r: 22 }, { key: "sewer", y: 690, r: 32 },
] as const;

export function UnderRoad({ state }: { state: "idle" | "error" | "done" }) {
  const svg = useRef<SVGSVGElement>(null);
  const light = (y: number | null) => {
    const groups = svg.current?.querySelectorAll<SVGGElement>("[data-y]") ?? [];
    let best: SVGGElement | null = null;
    if (y !== null) for (const g of groups) if (!best || Math.abs(Number(g.dataset.y) - y) < Math.abs(Number(best.dataset.y) - y)) best = g;
    groups.forEach((g) => g.toggleAttribute("data-lit", g === best));
  };
  return (
    <svg ref={svg} viewBox="0 0 800 820" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A cut through a road, showing pipes and cables at different depths" className="absolute inset-0 size-full"
      onPointerMove={(e) => {
        const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current?.getScreenCTM()?.inverse());
        light(at.y);
      }}
      onPointerLeave={() => light(null)}>
      <rect y="270" width="800" height="550" className="fill-[oklch(0.25_0.012_110)]" />
      {/* The open trench */}
      <path d="M300 262H500L470 740H330Z" className="fill-[oklch(0.34_0.016_100)]" />
      {PIPES.map(({ key, y, r }) => (
        <g key={key} data-y={y} className="group">
          <rect x="-10" y={y - r} width="820" height={r * 2} rx={r} className="fill-[oklch(0.5_0.012_110)] transition-[fill] duration-300 ease-out group-data-lit:fill-highlight" />
          <text x="400" y={y - r - 9} textAnchor="middle" className="fill-on-primary text-[18px] font-medium opacity-0 transition-opacity duration-300 group-data-lit:opacity-100">{PURPOSE_LABEL[key]}</text>
        </g>
      ))}
      <rect y="236" width="800" height="36" className="fill-[oklch(0.4_0.008_110)]" />
      <path d="M0 254H800" className="stroke-on-primary" strokeWidth="4" strokeDasharray="38 26" />
      {/* The cut. After signing in, the asphalt closes over it. */}
      <rect x="300" y="234" width="200" height="40" className={cn("origin-center transition-[scale] duration-700 ease-out [transform-box:fill-box]", state === "done" ? "scale-x-0" : "scale-x-100", "fill-[oklch(0.34_0.016_100)]")} />
      {/* The barrier turns red when something is wrong. */}
      <g className={cn("transition-opacity duration-400", state === "done" && "opacity-0")}>
        {[296, 494].map((x) => <rect key={x} x={x} y="176" width="10" height="62" className="fill-on-primary" />)}
        <rect x="276" y="176" width="248" height="28" rx="4" className={cn("transition-[fill] duration-300", state === "error" ? "fill-late" : "fill-highlight")} />
        {[300, 350, 400, 450].map((x) => <path key={x} d={`M${x} 204l16-28h22l-16 28z`} className="fill-foreground" />)}
      </g>
    </svg>
  );
}
