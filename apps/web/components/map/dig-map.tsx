"use client";
import type { GeoJSONSource, Map as MapLibre, StyleSpecification } from "maplibre-gl";
import { MapPin } from "@phosphor-icons/react";
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Map as BaseMap, MapMarker, MapPopup, MarkerContent } from "@/components/ui/map";
import type { Line, Point } from "@/lib/core/types";
import lightStyle from "@/public/map-light.json";
import streetStyle from "@/public/map-style.json";
import { CITIES, CITY_KEYS, DIVISIONS, divisionIn, isCity, viewOf, wholeOf, type City } from "@/lib/places";
import type { Tone } from "@/lib/store";
import { cn } from "@/lib/utils";
import { MapControls, settle, travel } from "./controls";
import { addCountry, addDistricts, DIVISION, LIVE, middleOf, shift, SMALL, type Pad } from "./live-layers";
import { MapPins } from "./pins";
import { LANES, Roads, ROADS } from "./roads";

export type MapDig = { id: string; line: Line; tone: Tone; /** Only the pins of the live map read the road. */ road?: string; /** Its district. Without it the closest town counts. */ city?: City };
type Props = {
  digs: MapDig[];
  active?: string | null;
  onHover?: (id: string | null) => void;
  /** `all` are the digs under the pointer, because one spot can have several. */
  onPick?: (id: string, all: string[]) => void;
  /** The line that is being drawn, and the presses it came from. */
  draft?: Line;
  stops?: Point[];
  /** Give this to draw. A press counts only on a road. The piece follows the road from the last press to this one, without the point where it starts. */
  onDraft?: (piece: Line) => void;
  /** Why a press added nothing. It is only a hint when the map came closer first. */
  onRefuse?: (why: string, hint?: boolean) => void;
  /** Move the camera to these lines when they change. */
  fit?: Line[];
  /** From far away every division is one circle, then every district. This runs when a district is pressed. Without it the map moves there. */
  onCity?: (city: City) => void;
  /** What to show beside the pointer, for every dig that lies under it. */
  tip?: (ids: string[]) => ReactNode;
  /** Shows the same box on this dig, for example while the pointer is over its row in a list. */
  tipOn?: string | null;
  /** The dig that is open. The camera goes there, and its details stand in a popup on the road. */
  chosen?: { id: string; line: Line; details: ReactNode; place?: string; onClose: () => void };
  /** A place that somebody searched for. */
  spot?: Point | null;
  /** The big map: every control, and one finger moves it. */
  full?: boolean;
  /** The live map of the website: a white country, round pins and the details beside the pin. It says how much of the map the parts around it cover. */
  live?: () => Pad;
  /** The white country without its neighbours, and circles that grow with their number. The red part counts what is late. */
  bubbles?: boolean;
  /** Where the buttons of the map stand. */
  controls?: string;
  className?: string;
};

const TONES: Tone[] = ["finished", "waiting", "planned", "digging", "late"];
/** Each kind also has its own line pattern, so nobody depends on the color. */
const DASH: Partial<Record<Tone, [number, number]>> = { planned: [0.8, 2.2], waiting: [0.01, 1.9] };
const DIG_WIDTH = 6;
/** Closer than this the lines show, further away the circles of the districts, then of the divisions. */
const NEAR = 9;
/** OpenFreeMap streets in our own calmer colors, with 34 layers instead of 55. When they do not answer, CARTO takes over. */
const STYLE = streetStyle as unknown as StyleSpecification;
const LIGHT = lightStyle as unknown as StyleSpecification;
const BACKUP = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
/** The lines fade in while the circles fade out. */
const CLOSE = ["interpolate", ["linear"], ["zoom"], NEAR - 0.6, 0, NEAR + 0.2, 1] as unknown as number;
const FAR = ["interpolate", ["linear"], ["zoom"], NEAR - 0.5, 1, NEAR + 0.3, 0] as unknown as number;
/** The area of a circle grows with its number, so 40 looks twice as much as 20. */
const SIZE = ["interpolate", ["linear"], ["sqrt", ["get", "count"]], 1, 11, 3, 17, 6, 29, 10.5, 46] as unknown as number;
const NAME_BELOW = ["interpolate", ["linear"], ["sqrt", ["get", "count"]], 1, ["literal", [0, 1.1]], 3, ["literal", [0, 1.6]], 6, ["literal", [0, 2.5]], 10.5, ["literal", [0, 3.8]]] as unknown as [number, number];
const EMPTY = { type: "FeatureCollection" as const, features: [] };

/** MapLibre cannot read OKLCH, so the browser turns the token into plain RGB first. */
function token(name: string, from: Element) {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  ctx.fillStyle = getComputedStyle(from).getPropertyValue(name).trim();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}

const lineData = (digs: MapDig[]) => ({
  type: "FeatureCollection" as const,
  features: digs.map((d) => ({ type: "Feature" as const, properties: { id: d.id, tone: d.tone }, geometry: { type: "LineString" as const, coordinates: d.line } })),
});
const nearestCity = ([lng, lat]: Point) => CITY_KEYS.reduce((best, c) => (Math.hypot(CITIES[c].center[0] - lng, CITIES[c].center[1] - lat) < Math.hypot(CITIES[best].center[0] - lng, CITIES[best].center[1] - lat) ? c : best));
/** One circle for each district and one for each division. The zoom says which of them show. */
const cityData = (digs: MapDig[]) => {
  const sums = new Map<string, number>(), lates = new Map<string, number>();
  digs.forEach((d) => { if (d.line[0]) { const c = d.city ?? nearestCity(d.line[0]); for (const k of [c, wholeOf(CITIES[c].division)]) { sums.set(k, (sums.get(k) ?? 0) + 1); if (d.tone === "late") lates.set(k, (lates.get(k) ?? 0) + 1); } } });
  return {
    type: "FeatureCollection" as const,
    features: [...sums].map(([k, n]) => { const d = divisionIn(k), { name, at } = d ? DIVISIONS[d] : { name: CITIES[k as City].name, at: CITIES[k as City].center }; return { type: "Feature" as const, properties: { city: k, name, count: n, late: lates.get(k) ?? 0, far: Boolean(d) }, geometry: { type: "Point" as const, coordinates: [...at] } }; }),
  };
};
const boundsOf = (lines: Line[]): [[number, number], [number, number]] => {
  const points = lines.flat();
  const [lngs, lats] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
};
const draftData = (line: Line, stops: Point[]) => ({
  type: "FeatureCollection" as const,
  features: [
    ...(line.length > 1 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: line } }] : []),
    ...stops.map((p) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: p } })),
  ],
});

/** Without WebGL the map cannot start. The page around it goes on. */
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.broken ? null : this.props.children; }
}

/** Stays beside the pointer and never leaves the map. Only its position changes, so it costs nothing. */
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

export function DigMap({ digs, active, onHover, onPick, draft, stops, onDraft, onRefuse, fit, onCity, tip, tipOn, chosen, spot, full, live, bubbles, controls, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [base, setBase] = useState<MapLibre | null>(null);
  const [style, setStyle] = useState<string | StyleSpecification>(live || bubbles ? LIGHT : STYLE);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const frame = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState<{ ids: string[]; x: number; y: number } | null>(null);
  const latest = useRef({ onHover, onPick, onDraft, onRefuse, stops, onCity, fit, full, chosen, live });
  useEffect(() => { latest.current = { onHover, onPick, onDraft, onRefuse, stops, onCity, fit, full, chosen, live }; });

  useEffect(() => {
    if (!base) return;
    const m = base;
    map.current = m;
    if (!latest.current.full && matchMedia("(pointer: coarse)").matches) m.cooperativeGestures.enable();
    m.touchZoomRotate.disableRotation();
    m.scrollZoom.setWheelZoomRate(1 / 380);
    let backup = false, streets = false, wired = false;
    m.on("sourcedata", (e) => { if (e.tile && e.sourceId === "openmaptiles") streets = true; });
    m.on("error", () => {
      if (streets || m.isStyleLoaded()) return;
      if (!backup) { backup = true; setState("loading"); setStyle(BACKUP); return; }
      setState((s) => (s === "ready" ? s : "failed"));
    });
    const lively = Boolean(latest.current.live);
    // The page around the map may give the kinds other colors.
    const color = (name: string) => token(name, frame.current ?? document.documentElement);
    // Our own drawing starts as soon as the style is there. The streets arrive behind it.
    const start = () => {
      if (m.getSource("digs")) return;
      if (lively || bubbles) void addCountry(m, () => map.current === m);
      m.addSource("digs", { type: "geojson", data: EMPTY });
      m.addSource("cities", { type: "geojson", data: EMPTY });
      m.addSource("draft", { type: "geojson", data: EMPTY });
      m.addSource("aim", { type: "geojson", data: EMPTY });
      // Every map style brings its own letters, so the labels use what is there.
      const letters = m.getStyle().layers.flatMap((l) => (l.type === "symbol" && Array.isArray(l.layout?.["text-font"]) ? [l.layout["text-font"] as string[]] : []));
      const font = letters.find((f) => f[0]?.includes("Bold")) ?? letters.find((f) => typeof f[0] === "string" && f[0] !== "literal") ?? ["Noto Sans Bold"];
      if (lively || bubbles) addDistricts(m, font);
      const round = { "line-cap": "round", "line-join": "round" } as const;
      // While somebody draws, every narrow lane stands out, because it can be chosen too.
      const streetSource = Object.entries(m.getStyle().sources).find(([, s]) => s.type === "vector")?.[0];
      if (latest.current.onDraft && streetSource) {
        const small = { type: "line", source: streetSource, "source-layer": "transportation", minzoom: ROADS - 0.6, layout: round, filter: ["any", ["match", ["get", "class"], ["minor", "service", "track"], true, false], ["all", ["==", ["get", "class"], "path"], ["match", ["get", "subclass"], LANES, true, false]]] as never } as const;
        const wide = (add: number) => ["interpolate", ["exponential", 1.5], ["zoom"], 13.5, 1.6 + add, 16, 5 + add, 20, 18 + add] as unknown as number;
        m.addLayer({ ...small, id: "lane-edge", paint: { "line-color": color("--line-strong"), "line-opacity": 0.55, "line-width": wide(1.6) } });
        m.addLayer({ ...small, id: "lane", paint: { "line-color": color("--surface"), "line-width": wide(0) } });
      }
      m.addLayer({ id: "active", type: "line", source: "digs", minzoom: NEAR, layout: round, filter: ["==", ["get", "id"], ""], paint: { "line-color": color("--highlight"), "line-width": lively ? LIVE.halo : 20, "line-opacity": 0, "line-opacity-transition": { duration: 220 } } });
      m.addLayer({ id: "edge", type: "line", source: "digs", minzoom: NEAR - 0.6, layout: round, paint: { "line-color": color("--surface"), "line-width": lively ? LIVE.edge : DIG_WIDTH + 4, "line-opacity": CLOSE } });
      // One source for all digs, so moving the map redraws one thing and not a hundred.
      for (const tone of TONES) {
        m.addLayer({ id: `dig-${tone}`, type: "line", source: "digs", minzoom: NEAR - 0.6, layout: round, filter: ["==", ["get", "tone"], tone],
          paint: { "line-color": color(tone === "waiting" ? "--muted" : `--${tone}`), "line-width": lively ? LIVE.dig : DIG_WIDTH, "line-opacity": CLOSE, ...(DASH[tone] ? { "line-dasharray": DASH[tone] } : {}) } });
      }
      m.addLayer({ id: "touch", type: "line", source: "digs", minzoom: NEAR, paint: { "line-width": 24, "line-opacity": 0 } });
      m.addLayer({ id: "draft-line", type: "line", source: "draft", layout: round, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": color("--foreground"), "line-width": 6 } });
      m.addLayer({ id: "draft-point", type: "circle", source: "draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 6, "circle-color": color("--highlight"), "circle-stroke-width": 2.5, "circle-stroke-color": color("--foreground") } });
      m.addLayer({ id: "aim", type: "circle", source: "aim", paint: { "circle-radius": 6, "circle-color": color("--surface"), "circle-stroke-width": 2.5, "circle-stroke-color": color("--foreground") } });

      if (!lively) for (const far of [true, false]) {
      const only = { source: "cities", filter: ["==", ["get", "far"], far] as never, ...(far ? { maxzoom: DIVISION } : { minzoom: DIVISION, maxzoom: NEAR + 0.3 }) }, id = far ? "division" : "city";
      m.addLayer({ id, type: "circle", ...only, paint: { "circle-radius": bubbles ? SIZE : ["interpolate", ["linear"], ["get", "count"], 1, 14, 40, 22], "circle-color": color(bubbles ? "--highlight" : "--primary"), "circle-stroke-width": bubbles ? 2 : 3, "circle-stroke-color": color(bubbles ? "--surface" : "--highlight"), "circle-opacity": FAR, "circle-stroke-opacity": FAR } });
      m.addLayer({ id: `${id}-count`, type: "symbol", ...only, layout: { "text-field": ["to-string", ["get", "count"]], "text-font": font, "text-size": 14, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": color(bubbles ? "--foreground" : "--on-primary"), "text-opacity": FAR } });
      if (bubbles) {
        const late = ["all", ["==", ["get", "far"], far], [">", ["get", "late"], 0]] as never;
        m.addLayer({ id: `${id}-late`, type: "circle", ...only, filter: late, paint: { "circle-radius": 9.5, "circle-color": color("--late"), "circle-stroke-width": 2, "circle-stroke-color": color("--surface"), "circle-translate": [17, -17], "circle-opacity": FAR, "circle-stroke-opacity": FAR } });
        m.addLayer({ id: `${id}-late-count`, type: "symbol", ...only, filter: late, layout: { "text-field": ["to-string", ["get", "late"]], "text-font": font, "text-size": 11, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": color("--surface"), "text-translate": [17, -17], "text-opacity": FAR } });
      }
      m.addLayer({ id: `${id}-name`, type: "symbol", ...only, layout: { "text-field": ["get", "name"], "text-font": font, "text-size": 13, "text-anchor": "top", "text-offset": bubbles ? NAME_BELOW : [0, 1.9], "text-allow-overlap": true }, paint: { "text-color": color("--foreground"), "text-halo-color": color("--surface"), "text-halo-width": 2, "text-opacity": FAR } });
      }
      if (!wired) { wired = true; wire(); }
      setState("ready");
    };
    const wire = () => {
      /** Shows a whole division, and always close enough that its districts part. */
      const closer = (area: Line, padding: number) => { const to = m.cameraForBounds(boundsOf([area]), { padding }); if (to) m.easeTo({ ...to, zoom: Math.max(Number(to.zoom), DIVISION + 0.35), duration: 1200, easing: travel }); };
      const cursor = (name: string) => { m.getCanvas().style.cursor = name || (latest.current.onDraft ? "crosshair" : ""); };
      m.on("click", "city", (e) => {
        const city = String(e.features?.[0]?.properties.city ?? "");
        if (!isCity(city) || m.getZoom() >= NEAR) return;
        if (latest.current.onCity) latest.current.onCity(city);
        else m.fitBounds(boundsOf([viewOf(city)]), { duration: 1400, easing: travel });
      });
      m.on("click", "division", (e) => {
        const d = divisionIn(String(e.features?.[0]?.properties.city ?? ""));
        if (d) closer(viewOf(wholeOf(d)), 24);
      });
      for (const id of ["division", "city"]) { m.on("mouseenter", id, () => cursor("pointer")); m.on("mouseleave", id, () => cursor("")); }

      const idsOf = (features?: { properties: Record<string, unknown> }[]) => [...new Set((features ?? []).map((f) => String(f.properties.id)))];
      let last = "";
      m.on("mousemove", "touch", (e) => {
        if (latest.current.onDraft || m.isMoving() || matchMedia("(hover: none)").matches) return;
        // Several digs can lie on one spot. All of them count, not only the top one.
        const ids = idsOf(e.features);
        setUnder({ ids, x: e.point.x, y: e.point.y });
        if (last === ids[0]) return;
        last = ids[0] ?? "";
        cursor("pointer");
        latest.current.onHover?.(last || null);
      });
      const leave = () => {
        setUnder(null);
        if (!last) return;
        last = "";
        cursor("");
        latest.current.onHover?.(null);
      };
      m.on("mouseleave", "touch", leave);
      m.on("click", "touch", (e) => {
        const ids = idsOf(e.features);
        if (ids[0] && !latest.current.onDraft) { leave(); latest.current.onPick?.(ids[0], ids); }
      });
      m.on("click", (e) => {
        if (m.getLayer("touch") && !m.queryRenderedFeatures(e.point, { layers: ["touch"] }).length) latest.current.chosen?.onClose();
        if (m.getZoom() < NEAR) return;
        const { onDraft: draw, onRefuse: refuse, stops: before } = latest.current;
        if (!draw) return;
        // The small roads are in the map only from close by, so a press from far away brings it there first.
        if (m.getZoom() < ROADS) { m.easeTo({ center: e.lngLat, zoom: ROADS + 0.4, duration: 1000, easing: travel }); refuse?.("Now press on the road", true); return; }
        roads.read(m);
        const last = before?.at(-1), at = roads.nearest([e.lngLat.lng, e.lngLat.lat], reach());
        if (!at) return refuse?.(m.areTilesLoaded() ? "There is no road at that spot. Press on a road" : "The roads are still loading. Press again in a moment");
        if (!last) return draw([at]);
        const way = roads.way(last, at);
        if (!way) return refuse?.("The roads do not meet between these points. Press closer to the last one");
        if (way.length > 1) draw(way.slice(1));
      });
      // While drawing, a dot on the road shows where a press would land.
      const roads = new Roads();
      const reach = () => (matchMedia("(pointer: coarse)").matches ? 30 : 18) * (m.unproject([0, 0]).distanceTo(m.unproject([100, 0])) / 100);
      const aim = (at: Point | null) => m.getSource<GeoJSONSource>("aim")?.setData(at ? { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: at } } : EMPTY);
      m.on("idle", () => { if (latest.current.onDraft) roads.read(m); });
      m.on("mousemove", (e) => { if (latest.current.onDraft && matchMedia("(hover: hover)").matches) aim(m.getZoom() < ROADS || m.isMoving() ? null : roads.nearest([e.lngLat.lng, e.lngLat.lat], reach())); });
      m.on("mouseout", () => { if (latest.current.onDraft) aim(null); });
      m.on("movestart", leave);
      if (latest.current.onDraft) m.getCanvas().style.cursor = "crosshair";
    };
    m.on("style.load", start);
    if (m.getStyle()) start();
    return () => { m.off("style.load", start); map.current = null; setState("loading"); };
  }, [base]);

  useEffect(() => {
    if (state !== "ready") return;
    map.current?.getSource<GeoJSONSource>("digs")?.setData(lineData(digs));
    map.current?.getSource<GeoJSONSource>("cities")?.setData(cityData(digs));
    if (map.current?.getLayer("district-name")) map.current.setFilter("district-name", ["!", ["in", ["get", "id"], ["literal", [...new Set(digs.flatMap((d) => d.city ?? []))]]]]);
  }, [digs, state]);
  useEffect(() => {
    if (state === "ready") map.current?.getSource<GeoJSONSource>("draft")?.setData(draftData(draft ?? [], stops ?? []));
  }, [draft, stops, state]);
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
    setPinned(tipOn && inView ? { ids: [tipOn], x: at.x, y: at.y } : null);
  }, [tipOn, digs, state]);
  const shown = [under, pinned].find((s) => s && !(chosen && s.ids.includes(chosen.id)));

  const fitKey = JSON.stringify(fit ?? []);
  useEffect(() => {
    const lines = JSON.parse(fitKey) as Line[];
    if (state !== "ready" || !lines.flat().length) return;
    const pad = latest.current.live?.();
    map.current?.fitBounds(boundsOf(lines), { padding: pad ?? Math.min(56, (box.current?.clientHeight ?? 300) / 8), maxZoom: pad ? 13.4 : 15.5, duration: 1400, easing: travel });
  }, [fitKey, state]);

  const [me, setMe] = useState<Point | null>(null);
  const point = spot ?? me;
  useEffect(() => {
    if (state === "ready" && point) map.current?.flyTo({ center: point, zoom: Math.max(map.current.getZoom(), 16), duration: 1600, easing: travel, offset: latest.current.live ? shift(latest.current.live()) : [0, 0] });
  }, [point, state]);
  const home = () => {
    const lines = fit?.length ? fit : [viewOf("all")];
    map.current?.fitBounds(boundsOf(lines), { padding: live?.() ?? 40, maxZoom: 15.5, duration: 1400, easing: travel });
  };
  // On the live map the names of the map makers stand folded behind the small "i" from the start. Their licence asks for them, so they are one press away.
  useEffect(() => {
    if (state !== "ready" || !latest.current.live) return;
    const m = map.current;
    const fold = () => { const names = box.current?.querySelector(".maplibregl-ctrl-attrib"); names?.classList.remove("maplibregl-compact-show"); names?.removeAttribute("open"); };
    // The names can arrive a moment later than the map. After the first rest only a press opens them.
    const rest = () => { fold(); m?.off("sourcedata", fold); };
    fold();
    m?.on("sourcedata", fold);
    m?.once("idle", rest);
    return () => { m?.off("sourcedata", fold); m?.off("idle", rest); };
  }, [state]);
  // Keys and the wheel keep MapLibre's own easing. Double click gets ours.
  useEffect(() => {
    const m = map.current;
    if (!m || state !== "ready") return;
    m.doubleClickZoom.disable();
    const near = (e: { lngLat: { lng: number; lat: number } }) => { if (!latest.current.onDraft) m.easeTo({ zoom: m.getZoom() + 1.2, around: e.lngLat as never, duration: 500, easing: settle }); };
    m.on("dblclick", near);
    return () => { m.off("dblclick", near); };
  }, [state]);

  const lastPlace = useRef<string | null>(null);
  const focusKey = JSON.stringify(chosen?.line ?? []);
  useEffect(() => {
    const line = JSON.parse(focusKey) as Line;
    if (!line.length) lastPlace.current = null;
    if (state !== "ready" || !line.length || !box.current) return;
    const pad = latest.current.live?.();
    if (pad && map.current) {
      // The next dig of the same cut is already in view, so nothing moves.
      const at = map.current.project(middleOf(line));
      const { clientWidth: w, clientHeight: h } = box.current;
      const same = lastPlace.current !== null && lastPlace.current === latest.current.chosen?.place;
      lastPlace.current = latest.current.chosen?.place ?? null;
      if (same && at.x > pad.left && at.x < w - pad.right && at.y > pad.top && at.y < h - pad.bottom) return;
      // The details stand beside the pin, on a phone below it.
      if (box.current.clientWidth < SMALL) pad.bottom = Math.min(320, box.current.clientHeight * 0.55);
      else pad.right = Math.max(pad.right, 350);
      map.current.flyTo({ center: middleOf(line), zoom: Math.max(13.2, Math.min(map.current.getZoom(), 14.8)), offset: shift(pad), duration: 1200, easing: travel });
      return;
    }
    // The popup stands above the dig, so the dig goes into the lower part of the map.
    const { clientWidth: w, clientHeight: h } = box.current;
    map.current?.fitBounds(boundsOf([line]), { padding: { top: Math.min(h * 0.68, w > 760 ? 500 : 400), bottom: Math.min(60, h * 0.1), left: 60, right: 70 }, maxZoom: 16.5, duration: 1600, easing: travel });
  }, [focusKey, state]);
  const middle = chosen?.line[Math.floor(chosen.line.length / 2)];

  return (
    <div ref={frame} className={cn("relative overflow-hidden bg-soft", className)}>
      <div ref={box} role="region" aria-label="Map of roadworks in Bangladesh" className={cn("absolute inset-0", state === "failed" && "invisible")}>
        <Guard onFail={() => setState("failed")}>
          <BaseMap ref={setBase} theme="light" styles={{ light: style, dark: style }} bounds={boundsOf(fit?.length ? fit : [viewOf("all")])} fitBoundsOptions={{ padding: live && typeof window !== "undefined" ? live() : 24, maxZoom: live ? 13.4 : 15.5 }}
            maxBounds={[[76, 15], [104, 32]]} dragRotate={false} pitchWithRotate={false} touchPitch={false} maxZoom={19} fadeDuration={150} refreshExpiredTiles={false} pixelRatio={typeof devicePixelRatio === "number" ? Math.min(devicePixelRatio, 2) : 1}>
            {chosen && middle && !live ? (
              <MapPopup key={chosen.id} longitude={middle[0]} latitude={middle[1]} offset={22} closeOnClick={false} focusAfterOpen={false} className="max-w-none rounded-lg border-0 bg-transparent p-0 shadow-none">{chosen.details}</MapPopup>
            ) : null}
            {point ? <MapMarker longitude={point[0]} latitude={point[1]} anchor="bottom"><MarkerContent className="cursor-default"><MapPin size={38} weight="fill" aria-label="The place you looked for" className="text-planned drop-shadow-sm" /></MarkerContent></MapMarker> : null}
          </BaseMap>
        </Guard>
      </div>
      <MapControls map={map} frame={frame} ready={state === "ready"} full={full} pad={live} onHome={home} onFound={setMe} className={cn(controls, state === "failed" && "hidden")} />
      {live && base && state === "ready" ? (
        <MapPins map={base} digs={digs} active={active} chosen={chosen} pad={live} onPick={(id, all) => onPick?.(id, all)} onUnder={(at) => { setUnder(at); onHover?.(at?.ids[0] ?? null); }}
          onNear={(lines, area) => {
            const to = area ? base.cameraForBounds(boundsOf(lines), { padding: live() }) : undefined;
            if (to) base.easeTo({ ...to, zoom: Math.max(Number(to.zoom), DIVISION + 0.35), duration: 1200, easing: travel });
            else base.fitBounds(boundsOf(lines), { padding: live(), maxZoom: 14.6, duration: 1200, easing: travel });
          }} />
      ) : null}
      {tip && shown ? <Beside at={shown}>{tip(shown.ids)}</Beside> : null}
      {state === "failed" ? <p className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-balance text-muted">The map could not load. The list still shows every roadwork.</p> : null}
    </div>
  );
}
