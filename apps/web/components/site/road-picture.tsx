"use client";
import { useEffect, useRef } from "react";
import { ink, loadAtlas, scale, spotOf, surface, trace } from "@/lib/atlas";
import type { Roadwork } from "@/lib/sample/data";

const ZOOM = 14.4;

/** The road itself, drawn from its true line, with the roadwork marked on it. */
export function RoadPicture({ roadwork, all, className }: { roadwork: Roadwork; all: Roadwork[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let old = false;
    const draw = async () => {
      const atlas = await loadAtlas().catch(() => null);
      if (old || !ref.current) return;
      const S = surface(ref.current), spot = spotOf(roadwork), v = { x: spot.x - 26 / scale(ZOOM), y: spot.y, z: ZOOM }, { c, w, h } = S;
      c.fillStyle = "#ecefec";
      c.fillRect(0, 0, w, h);
      if (atlas) { trace(S, v, atlas.road); ink(c, "#fff", 12); }
      trace(S, v, all.filter((d) => d.road === roadwork.road && d.city === roadwork.city).map(spotOf)); ink(c, "#fff", 20);
      trace(S, v, [spot]); ink(c, "#16402c", 20); ink(c, "#71d561", 14);
      c.setLineDash([7, 8]); c.lineCap = "butt"; ink(c, "#16402c", 2); c.setLineDash([]);
    };
    void draw();
    const watch = new ResizeObserver(() => void draw());
    if (ref.current) watch.observe(ref.current);
    return () => { old = true; watch.disconnect(); };
  }, [roadwork, all]);
  return <canvas ref={ref} aria-hidden className={className} />;
}
