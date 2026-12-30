"use client";
import type { GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import { MapPin } from "@phosphor-icons/react";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Map as BaseMap, MapMarker, MapPopup, MapRoute, MarkerContent, RouteMarker } from "@/components/ui/map";
import type { Line, Point } from "@/lib/core/types";
import { CITIES, CITY_KEYS, nearestCity, viewOf, type City } from "@/lib/places";
import { TONE_LABEL } from "@/lib/labels";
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
  /** The dig that is open. The camera goes there, and its details stand in a popup on the road. */
  chosen?: { id: string; line: Line; details: ReactNode; onClose: () => void };
  /** A place that somebody searched for. */
  spot?: Point | null;
  /** The big map: every control, and one finger moves it. */
  full?: boolean;
  className?: string;
};

/** Each kind also has its own line pattern, so nobody depends on the color. */
const DASH: Partial<Record<Tone, [number, number]>> = { planned: [0.8, 2.2], waiting: [0.01, 1.9] };
const DIG_WIDTH = 6;
/** Closer than this the lines show, further away the circles of the cities. */
const NEAR = 9;
/** The street map that mapcn uses. When it does not answer, OpenFreeMap takes over. */
const CARTO_KEY = process.env.NEXT_PUBLIC_CARTO_KEY;
const CARTO = `https://basemaps.cartocdn.com/gl/positron-gl-style/style.json${CARTO_KEY ? `?key=${CARTO_KEY}` : ""}`;
/** From here on the lines are long enough to see, so the dots go away. */
const CLEAR = 13.5;
const DOT: Record<Tone, string> = { digging: "bg-digging", planned: "bg-planned", late: "bg-late", finished: "bg-finished", waiting: "bg-muted" };
const FREE = "https://tiles.openfreemap.org/styles/positron";
const BARIKOI = process.env.NEXT_PUBLIC_BARIKOI_KEY;
const STYLE = BARIKOI ? `https://map.barikoi.com/styles/osm_barikoi_v1/style.json?key=${BARIKOI}` : CARTO;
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

type Spot = { ids: string[]; tone: Tone; at: Point };
/** Digs that lie on the same spot share one marker. */
const digSpots = (digs: MapDig[]) => {
  const spots: Spot[] = [];
  for (const d of digs) {
    const at = d.line[Math.floor(d.line.length / 2)];
    if (!at) continue;
    const near = spots.find((s) => Math.abs(s.at[0] - at[0]) < 0.0006 && Math.abs(s.at[1] - at[1]) < 0.0006);
    if (near) near.ids.push(d.id);
    else spots.push({ ids: [d.id], tone: d.tone, at });
  }
  return spots;
};
/** The markers lie inside the map, so the map hears their events too. */
const onMarker = (e: { originalEvent: Event }) => e.originalEvent.target instanceof Element && e.originalEvent.target.closest(".maplibregl-marker") !== null;

export function DigMap({ digs, active, onHover, onPick, draft, onDraft, fit, onCity, tip, tipOn, chosen, spot, full, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [base, setBase] = useState<MapLibre | null>(null);
  const [style, setStyle] = useState(STYLE);
  const [far, setFar] = useState(true);
  const [clear, setClear] = useState(false);
  /** The cities on the screen. Only their digs are drawn, so the map stays light. */
  const [sight, setSight] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const frame = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState<{ ids: string[]; at: Point } | null>(null);
  const latest = useRef({ onHover, onPick, onDraft, draft, onCity, fit, full, chosen });
  useEffect(() => { latest.current = { onHover, onPick, onDraft, draft, onCity, fit, full, chosen }; });

  useEffect(() => {
    if (!base) return;
    const m = base;
    map.current = m;
    if (!latest.current.full && matchMedia("(pointer: coarse)").matches) m.cooperativeGestures.enable();
    m.touchZoomRotate.disableRotation();
    m.scrollZoom.setWheelZoomRate(1 / 380);
    const measure = () => {
      setFar(m.getZoom() < NEAR);
      setClear(m.getZoom() >= CLEAR);
      const [[west, south], [east, north]] = m.getBounds().toArray() as [[number, number], [number, number]];
      setSight(CITY_KEYS.filter((c) => {
        const [[w, s], [e, n]] = boundsOf([viewOf(c)]);
        return w < east && e > west && s < north && n > south;
      }).join(" "));
    };
    measure();
    m.on("move", measure);
    let free = false;
    m.on("error", () => {
      if (m.isStyleLoaded()) return;
      if (!free) { free = true; setStyle(FREE); return; }
      setState((s) => (s === "ready" ? s : "failed"));
    });
    const start = () => {
      m.addSource("digs", { type: "geojson", data: EMPTY });
      m.addSource("draft", { type: "geojson", data: EMPTY });
      const round = { "line-cap": "round", "line-join": "round" } as const;
      m.addLayer({ id: "active", type: "line", source: "digs", minzoom: NEAR, layout: round, filter: ["==", ["get", "id"], ""], paint: { "line-color": token("--highlight"), "line-width": 20, "line-opacity": 0, "line-opacity-transition": { duration: 220 } } });
      m.addLayer({ id: "edge", type: "line", source: "digs", minzoom: NEAR, layout: round, paint: { "line-color": token("--surface"), "line-width": DIG_WIDTH + 4, "line-opacity": CLOSE } });
      m.addLayer({ id: "touch", type: "line", source: "digs", minzoom: NEAR, paint: { "line-width": 24, "line-opacity": 0 } });
      m.addLayer({ id: "draft-line", type: "line", source: "draft", layout: round, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": token("--foreground"), "line-width": 6 } });
      m.addLayer({ id: "draft-point", type: "circle", source: "draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 6, "circle-color": token("--highlight"), "circle-stroke-width": 2.5, "circle-stroke-color": token("--foreground") } });

      m.on("mousemove", "touch", (e) => {
        if (onMarker(e) || latest.current.onDraft || m.isMoving() || matchMedia("(hover: none)").matches) return;
        m.getCanvas().style.cursor = "pointer";
        // Several digs can lie on one spot. All of them count, not only the top one.
        const ids = [...new Set((e.features ?? []).map((f) => String(f.properties.id)))];
        setUnder({ ids, at: [e.lngLat.lng, e.lngLat.lat] });
        latest.current.onHover?.(ids[0] ?? null);
      });
      m.on("mouseleave", "touch", (e) => {
        if (onMarker(e)) return;
        m.getCanvas().style.cursor = latest.current.onDraft ? "crosshair" : "";
        setUnder(null);
        latest.current.onHover?.(null);
      });
      m.on("click", "touch", (e) => {
        if (onMarker(e)) return;
        const ids = [...new Set((e.features ?? []).map((f) => String(f.properties.id)))];
        if (ids[0] && !latest.current.onDraft) { setUnder(null); latest.current.onPick?.(ids[0], ids); }
      });
      m.on("click", (e) => {
        if (!onMarker(e) && !m.queryRenderedFeatures(e.point, { layers: ["touch"] }).length) latest.current.chosen?.onClose();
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
  const [pinned, setPinned] = useState<{ ids: string[]; at: Point } | null>(null);
  useEffect(() => {
    const line = tipOn ? digs.find((d) => d.id === tipOn)?.line : undefined;
    const middle = line?.[Math.floor(line.length / 2)];
    const at = state === "ready" && middle ? map.current?.project(middle) : undefined;
    const box = map.current?.getContainer();
    const inView = at && box && at.x > 0 && at.y > 0 && at.x < box.clientWidth && at.y < box.clientHeight;
    setPinned(tipOn && middle && inView ? { ids: [tipOn], at: middle } : null);
  }, [tipOn, digs, state]);
  const shown = [under, pinned].find((s) => s && !(chosen && s.ids.includes(chosen.id)));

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
  const near = useMemo(() => (far ? [] : digs.filter((d) => d.line[0] && sight.split(" ").includes(nearestCity(d.line[0])))), [digs, far, sight]);
  const color = useMemo(() => {
    const of = (name: string) => (state === "ready" ? token(name) : "");
    return { digging: of("--digging"), planned: of("--planned"), late: of("--late"), finished: of("--finished"), waiting: of("--muted") } satisfies Record<Tone, string>;
  }, [state]);
  // The lines come in with a fade.
  const [lit, setLit] = useState(false);
  useEffect(() => {
    if (far) { setLit(false); return; }
    const id = requestAnimationFrame(() => setLit(true));
    return () => cancelAnimationFrame(id);
  }, [far]);
  const spots = useMemo(() => (onPick && !onDraft && !clear ? digSpots(near) : []), [near, clear, onPick, onDraft]);
  const over = (s: Spot | null) => {
    if (s && map.current?.isMoving()) return;
    setUnder(s ? { ids: s.ids, at: s.at } : null);
    onHover?.(s?.ids[0] ?? null);
  };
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

  const focusKey = JSON.stringify(chosen?.line ?? []);
  useEffect(() => {
    const line = JSON.parse(focusKey) as Line;
    if (state !== "ready" || !line.length || !box.current) return;
    // The popup stands above the dig, so the dig goes into the lower part of the map.
    const { clientWidth: w, clientHeight: h } = box.current;
    map.current?.fitBounds(boundsOf([line]), { padding: { top: Math.min(h * 0.68, w > 760 ? 500 : 400), bottom: Math.min(60, h * 0.1), left: 60, right: 70 }, maxZoom: 16.5, duration: 1600, easing: travel });
  }, [focusKey, state]);
  const middle = chosen?.line[Math.floor(chosen.line.length / 2)];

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
            {state === "ready" ? near.map((d) => (
              <MapRoute key={d.id} id={d.id} coordinates={d.line} color={color[d.tone]} width={DIG_WIDTH} opacity={lit ? 1 : 0} dashArray={DASH[d.tone]} active={d.id === chosen?.id} beforeId="touch" interactive={false}>
                {d.id === chosen?.id ? (["start", "end"] as const).map((at) => (
                  <RouteMarker key={at} at={at}><MarkerContent className="cursor-default"><span className="block size-3.5 rounded-full border-3 border-primary bg-surface" /></MarkerContent></RouteMarker>
                )) : null}
              </MapRoute>
            )) : null}
            {spots.map((s) => (
              <MapMarker key={s.ids[0]} longitude={s.at[0]} latitude={s.at[1]}>
                <MarkerContent>
                  <button type="button" aria-label={s.ids.length > 1 ? `${s.ids.length} digs on this spot` : `A dig, ${TONE_LABEL[s.tone]}`}
                    onPointerEnter={(e) => { if (e.pointerType === "mouse") over(s); }} onPointerLeave={() => over(null)} onClick={() => { setUnder(null); onPick?.(s.ids[0]!, s.ids); }}
                    className="grid size-6 place-items-center rounded-full transition-opacity duration-200 starting:opacity-0 pointer-coarse:size-9">
                    <span className={cn("block size-3.5 rounded-full border-2 border-surface shadow-md transition-[outline-color] duration-150 outline-2 outline-transparent", DOT[s.tone], active && s.ids.includes(active) && "outline-primary")} />
                  </button>
                </MarkerContent>
              </MapMarker>
            ))}
            {chosen && middle ? (
              <MapPopup key={chosen.id} longitude={middle[0]} latitude={middle[1]} offset={22} closeOnClick={false} focusAfterOpen={false} className="max-w-none rounded-lg border-0 bg-transparent p-0 shadow-none">{chosen.details}</MapPopup>
            ) : null}
            {tip && shown ? (
              <MapPopup longitude={shown.at[0]} latitude={shown.at[1]} offset={20} closeOnClick={false} focusAfterOpen={false} className="max-w-none rounded-lg border-0 bg-transparent p-0 shadow-none transition-none">
                <div role="status">{tip(shown.ids)}</div>
              </MapPopup>
            ) : null}
            {point ? <MapMarker longitude={point[0]} latitude={point[1]} anchor="bottom"><MarkerContent className="cursor-default"><MapPin size={38} weight="fill" aria-label="The place you looked for" className="text-planned drop-shadow-sm" /></MarkerContent></MapMarker> : null}
          </BaseMap>
        </Guard>
      </div>
      <MapControls map={map} frame={frame} ready={state === "ready"} full={full} onHome={home} onFound={setMe} className={state === "failed" ? "hidden" : undefined} />
      {state === "failed" ? <p className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-balance text-muted">The map could not load. The list still shows every dig.</p> : null}
    </div>
  );
}
