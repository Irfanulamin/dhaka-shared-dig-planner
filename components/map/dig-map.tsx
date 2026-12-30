"use client";
import type { GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Line, Point } from "@/lib/core/types";
import { CITIES, CITY_KEYS, isCity, nearestCity, viewOf, type City } from "@/lib/places";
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
  /** From far away every city is one circle. This runs when one is pressed. Without it the map moves there. */
  onCity?: (city: City) => void;
  className?: string;
};

const TONES: Tone[] = ["finished", "waiting", "planned", "digging", "late"];
/** Each kind also has its own line pattern, so nobody depends on the color. */
const DASH: Partial<Record<Tone, number[]>> = { planned: [1.6, 1], waiting: [0.4, 1.4] };
/** Closer than this the lines show, further away the circles of the cities. */
const NEAR = 9;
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
const cityData = (digs: MapDig[]) => {
  const sums = new Map<City, number>();
  digs.forEach((d) => { if (d.line[0]) { const c = nearestCity(d.line[0]); sums.set(c, (sums.get(c) ?? 0) + 1); } });
  return {
    type: "FeatureCollection" as const,
    features: CITY_KEYS.filter((c) => sums.has(c)).map((c) => ({ type: "Feature" as const, properties: { city: c, name: CITIES[c].name, count: sums.get(c)! }, geometry: { type: "Point" as const, coordinates: [...CITIES[c].center] } })),
  };
};
const boundsOf = (lines: Line[]): [[number, number], [number, number]] => {
  const points = lines.flat();
  const [lngs, lats] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
};
const draftData = (line: Line) => ({
  type: "FeatureCollection" as const,
  features: [
    ...(line.length > 1 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: line } }] : []),
    ...line.map((p) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: p } })),
  ],
});

export function DigMap({ digs, active, onHover, onPick, draft, onDraft, fit, onCity, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const latest = useRef({ onHover, onPick, onDraft, draft, onCity, fit });
  useEffect(() => { latest.current = { onHover, onPick, onDraft, draft, onCity, fit }; });

  useEffect(() => {
    let gone = false;
    void (async () => {
      const lib = await import("maplibre-gl");
      if (gone || !box.current) return;
      lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      const m = new lib.Map({
        container: box.current, style: "https://tiles.openfreemap.org/styles/positron", bounds: boundsOf(latest.current.fit?.length ? latest.current.fit : [viewOf("all")]), fitBoundsOptions: { padding: 24, maxZoom: 15.5 },
        maxBounds: [[76, 15], [104, 32]], attributionControl: { compact: true }, dragRotate: false,
        cooperativeGestures: matchMedia("(pointer: coarse)").matches,
      });
      map.current = m;
      m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
      m.on("error", () => { if (!m.isStyleLoaded()) setState((s) => (s === "ready" ? s : "failed")); });
      m.on("load", () => {
        m.addSource("digs", { type: "geojson", data: EMPTY });
        m.addSource("cities", { type: "geojson", data: EMPTY });
        m.addSource("draft", { type: "geojson", data: EMPTY });
        const round = { "line-cap": "round", "line-join": "round" } as const;
        m.addLayer({ id: "active", type: "line", source: "digs", minzoom: NEAR, layout: round, filter: ["==", ["get", "id"], ""], paint: { "line-color": token("--highlight"), "line-width": 18 } });
        m.addLayer({ id: "edge", type: "line", source: "digs", minzoom: NEAR, layout: round, paint: { "line-color": token("--surface"), "line-width": 9 } });
        for (const tone of TONES) {
          m.addLayer({
            id: `dig-${tone}`, type: "line", source: "digs", minzoom: NEAR, filter: ["==", ["get", "tone"], tone], layout: DASH[tone] ? { "line-join": "round" } : round,
            paint: { "line-color": token(tone === "waiting" ? "--muted" : `--${tone}`), "line-width": tone === "finished" ? 4 : 6, ...(DASH[tone] ? { "line-dasharray": DASH[tone] } : {}) },
          });
        }
        m.addLayer({ id: "touch", type: "line", source: "digs", minzoom: NEAR, paint: { "line-width": 24, "line-opacity": 0 } });
        m.addLayer({ id: "draft-line", type: "line", source: "draft", layout: round, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": token("--foreground"), "line-width": 6 } });
        m.addLayer({ id: "draft-point", type: "circle", source: "draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 6, "circle-color": token("--highlight"), "circle-stroke-width": 2.5, "circle-stroke-color": token("--foreground") } });

        m.addLayer({ id: "city", type: "circle", source: "cities", maxzoom: NEAR, paint: { "circle-radius": ["interpolate", ["linear"], ["get", "count"], 1, 15, 40, 24], "circle-color": token("--foreground"), "circle-stroke-width": 3, "circle-stroke-color": token("--highlight") } });
        m.addLayer({ id: "city-count", type: "symbol", source: "cities", maxzoom: NEAR, layout: { "text-field": ["to-string", ["get", "count"]], "text-font": ["Noto Sans Bold"], "text-size": 14, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": token("--on-primary") } });
        m.addLayer({ id: "city-name", type: "symbol", source: "cities", maxzoom: NEAR, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-anchor": "top", "text-offset": [0, 1.9], "text-allow-overlap": true }, paint: { "text-color": token("--foreground"), "text-halo-color": token("--surface"), "text-halo-width": 2 } });
        m.on("click", "city", (e) => {
          const city = String(e.features?.[0]?.properties.city ?? "");
          if (!isCity(city)) return;
          if (latest.current.onCity) latest.current.onCity(city);
          else m.fitBounds(boundsOf([viewOf(city)]), { duration: 900 });
        });
        m.on("mouseenter", "city", () => { m.getCanvas().style.cursor = "pointer"; });
        m.on("mouseleave", "city", () => { m.getCanvas().style.cursor = latest.current.onDraft ? "crosshair" : ""; });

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
          if (m.getZoom() < NEAR) return;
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
    if (state === "ready") map.current?.getSource<GeoJSONSource>("cities")?.setData(cityData(digs));
  }, [digs, state]);
  useEffect(() => {
    if (state === "ready") map.current?.getSource<GeoJSONSource>("draft")?.setData(draftData(draft ?? []));
  }, [draft, state]);
  useEffect(() => {
    if (state === "ready") map.current?.setFilter("active", ["==", ["get", "id"], active ?? ""]);
  }, [active, state]);

  const fitKey = JSON.stringify(fit ?? []);
  useEffect(() => {
    const lines = JSON.parse(fitKey) as Line[];
    if (state !== "ready" || !lines.flat().length) return;
    map.current?.fitBounds(boundsOf(lines), { padding: Math.min(56, (box.current?.clientHeight ?? 300) / 8), maxZoom: 15.5, duration: 900 });
  }, [fitKey, state]);

  return (
    <div className={cn("relative overflow-hidden bg-soft", className)}>
      {/* MapLibre sets its own position on this box, so the size comes from the inline style. */}
      <div ref={box} role="region" aria-label="Map of road digs in Bangladesh" style={{ position: "absolute", inset: 0 }} className={cn("transition-opacity duration-400", state === "ready" ? "opacity-100" : "opacity-0")} />
      {state === "failed" ? <p className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-balance text-muted">The map could not load. The list still shows every dig.</p> : null}
    </div>
  );
}
