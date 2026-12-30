"use client";
import type { GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Line, Point } from "@/lib/core/types";
import type { Tone } from "@/lib/store";
import { cn } from "@/lib/utils";

export type MapDig = { id: string; line: Line; tone: Tone };
type Props = {
  digs: MapDig[];
  active?: string | null;
  onHover?: (id: string | null) => void;
  onPick?: (id: string) => void;
  /** Give this to draw: every click adds a point. */
  draft?: Line;
  onDraft?: (line: Line) => void;
  /** Move the camera to these lines when they change. */
  fit?: Line[];
  className?: string;
};

const TONES: Tone[] = ["finished", "waiting", "planned", "digging", "late"];
/** Each kind also has its own line pattern, so nobody depends on the color. */
const DASH: Partial<Record<Tone, number[]>> = { planned: [1.6, 1], waiting: [0.4, 1.4] };
const EMPTY = { type: "FeatureCollection" as const, features: [] };

/** MapLibre cannot read OKLCH, so the browser turns the token into plain RGB first. */
function token(name: string) {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}

const lineData = (digs: MapDig[]) => ({
  type: "FeatureCollection" as const,
  features: digs.map((d) => ({ type: "Feature" as const, properties: { id: d.id, tone: d.tone }, geometry: { type: "LineString" as const, coordinates: d.line } })),
});
const draftData = (line: Line) => ({
  type: "FeatureCollection" as const,
  features: [
    ...(line.length > 1 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: line } }] : []),
    ...line.map((p) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: p } })),
  ],
});

export function DigMap({ digs, active, onHover, onPick, draft, onDraft, fit, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const latest = useRef({ onHover, onPick, onDraft, draft });
  useEffect(() => { latest.current = { onHover, onPick, onDraft, draft }; });

  useEffect(() => {
    let gone = false;
    void (async () => {
      const lib = await import("maplibre-gl");
      if (gone || !box.current) return;
      lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      const m = new lib.Map({
        container: box.current, style: "https://tiles.openfreemap.org/styles/positron", center: [90.396, 23.782], zoom: 11.6,
        maxBounds: [[90.2, 23.6], [90.62, 23.98]], attributionControl: { compact: true }, dragRotate: false,
        cooperativeGestures: matchMedia("(pointer: coarse)").matches,
      });
      map.current = m;
      m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
      m.on("error", () => { if (!m.isStyleLoaded()) setState((s) => (s === "ready" ? s : "failed")); });
      m.on("load", () => {
        m.addSource("digs", { type: "geojson", data: EMPTY });
        m.addSource("draft", { type: "geojson", data: EMPTY });
        const round = { "line-cap": "round", "line-join": "round" } as const;
        m.addLayer({ id: "active", type: "line", source: "digs", layout: round, filter: ["==", ["get", "id"], ""], paint: { "line-color": token("--highlight"), "line-width": 18 } });
        m.addLayer({ id: "edge", type: "line", source: "digs", layout: round, paint: { "line-color": token("--surface"), "line-width": 9 } });
        for (const tone of TONES) {
          m.addLayer({
            id: `dig-${tone}`, type: "line", source: "digs", filter: ["==", ["get", "tone"], tone], layout: DASH[tone] ? { "line-join": "round" } : round,
            paint: { "line-color": token(tone === "waiting" ? "--muted" : `--${tone}`), "line-width": tone === "finished" ? 4 : 6, ...(DASH[tone] ? { "line-dasharray": DASH[tone] } : {}) },
          });
        }
        m.addLayer({ id: "touch", type: "line", source: "digs", paint: { "line-width": 24, "line-opacity": 0 } });
        m.addLayer({ id: "draft-line", type: "line", source: "draft", layout: round, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": token("--foreground"), "line-width": 6 } });
        m.addLayer({ id: "draft-point", type: "circle", source: "draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 6, "circle-color": token("--highlight"), "circle-stroke-width": 2.5, "circle-stroke-color": token("--foreground") } });

        m.on("mousemove", "touch", (e) => {
          if (latest.current.onDraft) return;
          m.getCanvas().style.cursor = "pointer";
          latest.current.onHover?.(String(e.features?.[0]?.properties.id ?? ""));
        });
        m.on("mouseleave", "touch", () => {
          m.getCanvas().style.cursor = latest.current.onDraft ? "crosshair" : "";
          latest.current.onHover?.(null);
        });
        m.on("click", "touch", (e) => {
          const id = e.features?.[0]?.properties.id;
          if (id && !latest.current.onDraft) latest.current.onPick?.(String(id));
        });
        m.on("click", (e) => {
          const { onDraft: draw, draft: line } = latest.current;
          draw?.([...(line ?? []), [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))] as Point]);
        });
        if (latest.current.onDraft) m.getCanvas().style.cursor = "crosshair";
        setState("ready");
      });
    })().catch(() => { if (!gone) setState("failed"); });
    return () => { gone = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (state === "ready") map.current?.getSource<GeoJSONSource>("digs")?.setData(lineData(digs));
  }, [digs, state]);
  useEffect(() => {
    if (state === "ready") map.current?.getSource<GeoJSONSource>("draft")?.setData(draftData(draft ?? []));
  }, [draft, state]);
  useEffect(() => {
    if (state === "ready") map.current?.setFilter("active", ["==", ["get", "id"], active ?? ""]);
  }, [active, state]);

  const fitKey = JSON.stringify(fit ?? []);
  useEffect(() => {
    const points = (JSON.parse(fitKey) as Line[]).flat();
    if (state !== "ready" || points.length === 0) return;
    const lngs = points.map((p) => p[0]);
    const lats = points.map((p) => p[1]);
    map.current?.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 56, maxZoom: 15.5, duration: 700 });
  }, [fitKey, state]);

  return (
    <div className={cn("relative overflow-hidden bg-soft", className)}>
      {/* MapLibre sets its own position on this box, so the size comes from the inline style. */}
      <div ref={box} role="region" aria-label="Map of road digs in Dhaka" style={{ position: "absolute", inset: 0 }} className={cn("transition-opacity duration-400", state === "ready" ? "opacity-100" : "opacity-0")} />
      {state === "failed" ? <p className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-balance text-muted">The map could not load. The list still shows every dig.</p> : null}
    </div>
  );
}
