"use client";
import type { GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import { MapPin } from "@phosphor-icons/react";
import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Map as BaseMap, MapMarker, MarkerContent } from "@/components/ui/map";
import type { Line, Point } from "@/lib/core/types";
import { CITIES, CITY_KEYS, nearestCity, viewOf, type City } from "@/lib/places";
import type { Tone } from "@/lib/store";
import { cn } from "@/lib/utils";
import { MapControls, settle, travel } from "./controls";

export type MapDig = { id: string; line: Line; tone: Tone };
type Props = {
  digs: MapDig[];
  active?: string | null;
  onHover?: (id: string | null) => void;
  /** `all` are the digs under the pointer, because one spot can have several. */
  onPick?: (id: string, all: string[]) => void;
  /** Give this to draw: every click adds a point. */
  draft?: Line;
  onDraft?: (line: Line) => void;
  /** Move the camera to these lines when they change. */
  fit?: Line[];
  /** From far away every city is one circle. This runs when one is pressed. Without it the map moves there. */
  onCity?: (city: City) => void;
  /** What to show beside the pointer, for every dig that lies under it. */
  tip?: (ids: string[]) => ReactNode;
  /** Shows the same box on this dig, for example while the pointer is over its row in a list. */
  tipOn?: string | null;
  /** The camera goes here when it changes. */
  focus?: Line;
  /** A place that somebody searched for. */
  spot?: Point | null;
  /** The big map: every control, and one finger moves it. */
  full?: boolean;
  className?: string;
};

const TONES: Tone[] = ["finished", "waiting", "planned", "digging", "late"];
/** Each kind also has its own line pattern, so nobody depends on the color. */
const DASH: Partial<Record<Tone, number[]>> = { planned: [1.6, 1], waiting: [0.4, 1.4] };
/** Closer than this the lines show, further away the circles of the cities. */
const NEAR = 9;
const FREE = "https://tiles.openfreemap.org/styles/positron";
const BARIKOI = process.env.NEXT_PUBLIC_BARIKOI_KEY;
const STYLE = BARIKOI ? `https://map.barikoi.com/styles/osm_barikoi_v1/style.json?key=${BARIKOI}` : FREE;
/** The lines fade in while the circles of the cities fade out. */
const CLOSE = ["interpolate", ["linear"], ["zoom"], NEAR - 0.6, 0, NEAR + 0.2, 1] as unknown as number;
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
const cityCounts = (digs: MapDig[]) => {
  const sums = new Map<City, number>();
  digs.forEach((d) => { if (d.line[0]) { const c = nearestCity(d.line[0]); sums.set(c, (sums.get(c) ?? 0) + 1); } });
  return CITY_KEYS.flatMap((c) => (sums.has(c) ? [{ city: c, count: sums.get(c)! }] : []));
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

/** Without WebGL the map cannot start. The page around it goes on. */
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.broken ? null : this.props.children; }
}

/** Stays beside the pointer and never leaves the map. */
function Beside({ at, children }: { at: { x: number; y: number }; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current, map = box?.parentElement;
    if (!box || !map) return;
    const [w, h] = [box.offsetWidth, box.offsetHeight];
    const x = at.x + 16 + w > map.clientWidth - 8 ? at.x - 16 - w : at.x + 16;
    const y = at.y + 16 + h > map.clientHeight - 8 ? at.y - 16 - h : at.y + 16;
    box.style.translate = `${Math.max(8, Math.min(x, map.clientWidth - w - 8))}px ${Math.max(8, Math.min(y, map.clientHeight - h - 8))}px`;
  });
  return <div ref={ref} role="status" className="pointer-events-none absolute top-0 left-0 z-10">{children}</div>;
}

export function DigMap({ digs, active, onHover, onPick, draft, onDraft, fit, onCity, tip, tipOn, focus, spot, full, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [base, setBase] = useState<MapLibre | null>(null);
  const [style, setStyle] = useState(STYLE);
  const [far, setFar] = useState(true);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const frame = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState<{ ids: string[]; x: number; y: number } | null>(null);
  const latest = useRef({ onHover, onPick, onDraft, draft, onCity, fit, full });
  useEffect(() => { latest.current = { onHover, onPick, onDraft, draft, onCity, fit, full }; });

  useEffect(() => {
    if (!base) return;
    const m = base;
    map.current = m;
    if (!latest.current.full && matchMedia("(pointer: coarse)").matches) m.cooperativeGestures.enable();
    m.touchZoomRotate.disableRotation();
    m.scrollZoom.setWheelZoomRate(1 / 380);
    const measure = () => setFar(m.getZoom() < NEAR);
    measure();
    m.on("zoom", measure);
    let free = STYLE === FREE;
    m.on("error", () => {
      if (m.isStyleLoaded()) return;
      // Barikoi has a monthly limit. When it says no, the free map takes over.
      if (!free) { free = true; setStyle(FREE); return; }
      setState((s) => (s === "ready" ? s : "failed"));
    });
    const start = () => {
      m.addSource("digs", { type: "geojson", data: EMPTY });
      m.addSource("draft", { type: "geojson", data: EMPTY });
      const round = { "line-cap": "round", "line-join": "round" } as const;
      m.addLayer({ id: "active", type: "line", source: "digs", minzoom: NEAR, layout: round, filter: ["==", ["get", "id"], ""], paint: { "line-color": token("--highlight"), "line-width": 20, "line-opacity": 0, "line-opacity-transition": { duration: 220 } } });
      m.addLayer({ id: "edge", type: "line", source: "digs", minzoom: NEAR, layout: round, paint: { "line-color": token("--surface"), "line-width": ["interpolate", ["linear"], ["zoom"], NEAR, 5, 14, 10, 18, 18], "line-opacity": CLOSE } });
      for (const tone of TONES) {
        m.addLayer({
          id: `dig-${tone}`, type: "line", source: "digs", minzoom: NEAR, filter: ["==", ["get", "tone"], tone], layout: DASH[tone] ? { "line-join": "round" } : round,
          paint: { "line-color": token(tone === "waiting" ? "--muted" : `--${tone}`), "line-width": ["interpolate", ["linear"], ["zoom"], NEAR, 3, 14, tone === "finished" ? 4.5 : 6.5, 18, 13], "line-opacity": CLOSE, ...(DASH[tone] ? { "line-dasharray": DASH[tone] } : {}) },
        });
      }
      m.addLayer({ id: "touch", type: "line", source: "digs", minzoom: NEAR, paint: { "line-width": 24, "line-opacity": 0 } });
      m.addLayer({ id: "draft-line", type: "line", source: "draft", layout: round, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": token("--foreground"), "line-width": 6 } });
      m.addLayer({ id: "draft-point", type: "circle", source: "draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 6, "circle-color": token("--highlight"), "circle-stroke-width": 2.5, "circle-stroke-color": token("--foreground") } });

      m.on("mousemove", "touch", (e) => {
        if (latest.current.onDraft || m.isMoving() || matchMedia("(hover: none)").matches) return;
        m.getCanvas().style.cursor = "pointer";
        // Several digs can lie on one spot. All of them count, not only the top one.
        const ids = [...new Set((e.features ?? []).map((f) => String(f.properties.id)))];
        setUnder({ ids, x: e.point.x, y: e.point.y });
        latest.current.onHover?.(ids[0] ?? null);
      });
      m.on("mouseleave", "touch", () => {
        m.getCanvas().style.cursor = latest.current.onDraft ? "crosshair" : "";
        setUnder(null);
        latest.current.onHover?.(null);
      });
      m.on("click", "touch", (e) => {
        const ids = [...new Set((e.features ?? []).map((f) => String(f.properties.id)))];
        if (ids[0] && !latest.current.onDraft) { setUnder(null); latest.current.onPick?.(ids[0], ids); }
      });
      m.on("click", (e) => {
        if (m.getZoom() < NEAR) return;
        const { onDraft: draw, draft: line } = latest.current;
        draw?.([...(line ?? []), [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))] as Point]);
      });
      m.on("movestart", () => setUnder(null));
      if (latest.current.onDraft) m.getCanvas().style.cursor = "crosshair";
      setState("ready");
    };
    if (m.loaded()) start();
    else m.once("load", start);
    return () => { map.current = null; setState("loading"); };
  }, [base]);

  useEffect(() => {
    if (state === "ready") map.current?.getSource<GeoJSONSource>("digs")?.setData(lineData(digs));
  }, [digs, state]);
  useEffect(() => {
    if (state === "ready") map.current?.getSource<GeoJSONSource>("draft")?.setData(draftData(draft ?? []));
  }, [draft, state]);
  useEffect(() => {
    if (state !== "ready") return;
    if (active) map.current?.setFilter("active", ["==", ["get", "id"], active]);
    map.current?.setPaintProperty("active", "line-opacity", active ? 1 : 0);
  }, [active, state]);

  // A row in the list shows the same box at the middle of its line.
  const [pinned, setPinned] = useState<{ ids: string[]; x: number; y: number } | null>(null);
  useEffect(() => {
    const line = tipOn ? digs.find((d) => d.id === tipOn)?.line : undefined;
    const middle = line?.[Math.floor(line.length / 2)];
    const at = state === "ready" && middle ? map.current?.project(middle) : undefined;
    const box = map.current?.getContainer();
    const inView = at && box && at.x > 0 && at.y > 0 && at.x < box.clientWidth && at.y < box.clientHeight;
    setPinned(tipOn && at && inView ? { ids: [tipOn], x: at.x, y: at.y } : null);
  }, [tipOn, digs, state]);
  const shown = under ?? pinned;

  const fitKey = JSON.stringify(fit ?? []);
  useEffect(() => {
    const lines = JSON.parse(fitKey) as Line[];
    if (state !== "ready" || !lines.flat().length) return;
    map.current?.fitBounds(boundsOf(lines), { padding: Math.min(56, (box.current?.clientHeight ?? 300) / 8), maxZoom: 15.5, duration: 1400, easing: travel });
  }, [fitKey, state]);

  const [me, setMe] = useState<Point | null>(null);
  const point = spot ?? me;
  useEffect(() => {
    if (state === "ready" && point) map.current?.flyTo({ center: point, zoom: Math.max(map.current.getZoom(), 16), duration: 1600, easing: travel });
  }, [point, state]);
  const cities = useMemo(() => cityCounts(digs), [digs]);
  const toCity = (city: City) => (onCity ? onCity(city) : map.current?.fitBounds(boundsOf([viewOf(city)]), { duration: 1400, easing: travel }));
  const home = () => {
    const lines = fit?.length ? fit : [viewOf("all")];
    map.current?.fitBounds(boundsOf(lines), { padding: 40, maxZoom: 15.5, duration: 1400, easing: travel });
  };
  // Keys and the wheel keep MapLibre's own easing. Double click gets ours.
  useEffect(() => {
    const m = map.current;
    if (!m || state !== "ready") return;
    m.doubleClickZoom.disable();
    const near = (e: { lngLat: { lng: number; lat: number } }) => { if (!latest.current.onDraft) m.easeTo({ zoom: m.getZoom() + 1.2, around: e.lngLat as never, duration: 500, easing: settle }); };
    m.on("dblclick", near);
    return () => { m.off("dblclick", near); };
  }, [state]);

  const focusKey = JSON.stringify(focus ?? []);
  useEffect(() => {
    const line = JSON.parse(focusKey) as Line;
    if (state !== "ready" || !line.length || !box.current) return;
    // The details cover one side of a wide map, so the dig goes beside them.
    const wide = box.current.clientWidth > 760;
    map.current?.fitBounds(boundsOf([line]), { padding: { top: 90, bottom: 80, left: wide ? 400 : 60, right: 80 }, maxZoom: 16.5, duration: 1600, easing: travel });
  }, [focusKey, state]);

  return (
    <div ref={frame} className={cn("relative overflow-hidden bg-soft", className)}>
      <div ref={box} role="region" aria-label="Map of road digs in Bangladesh" className={cn("absolute inset-0", state === "failed" && "invisible")}>
        <Guard onFail={() => setState("failed")}>
          <BaseMap ref={setBase} theme="light" styles={{ light: style, dark: style }} bounds={boundsOf(fit?.length ? fit : [viewOf("all")])} fitBoundsOptions={{ padding: 24, maxZoom: 15.5 }}
            maxBounds={[[76, 15], [104, 32]]} dragRotate={false} pitchWithRotate={false} touchPitch={false} maxZoom={19} fadeDuration={250}>
            {cities.map(({ city, count }) => (
              <MapMarker key={city} longitude={CITIES[city].center[0]} latitude={CITIES[city].center[1]}>
                <MarkerContent>
                  <button type="button" inert={!far} aria-label={`${CITIES[city].name}, ${count} digs`} onClick={() => toCity(city)}
                    className={cn("group relative grid size-11 place-items-center transition-opacity duration-300", !far && "opacity-0")}>
                    <span style={{ width: 28 + Math.min(count, 40) * 0.4, height: 28 + Math.min(count, 40) * 0.4 }} className="grid place-items-center rounded-full border-3 border-highlight bg-primary text-sm font-semibold text-on-primary tabular-nums shadow-float transition-colors duration-150 group-hover:bg-primary-hover">{count}</span>
                    <span className="pointer-events-none absolute top-full rounded-md bg-surface px-1.5 text-xs font-medium whitespace-nowrap shadow-float">{CITIES[city].name}</span>
                  </button>
                </MarkerContent>
              </MapMarker>
            ))}
            {point ? <MapMarker longitude={point[0]} latitude={point[1]} anchor="bottom"><MarkerContent className="cursor-default"><MapPin size={38} weight="fill" aria-label="The place you looked for" className="text-planned drop-shadow-sm" /></MarkerContent></MapMarker> : null}
          </BaseMap>
        </Guard>
      </div>
      <MapControls map={map} frame={frame} ready={state === "ready"} full={full} onHome={home} onFound={setMe} className={state === "failed" ? "hidden" : undefined} />
      {tip && shown ? <Beside at={shown}>{tip(shown.ids)}</Beside> : null}
      {state === "failed" ? <p className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-balance text-muted">The map could not load. The list still shows every dig.</p> : null}
    </div>
  );
}
