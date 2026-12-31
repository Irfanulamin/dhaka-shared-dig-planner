import type { ExpressionSpecification, Map as MapLibre } from "maplibre-gl";
import { loadAtlas, type Shape } from "@/lib/atlas";
import type { Line, Point } from "@/lib/core/types";
import { CITIES, CITY_KEYS } from "@/lib/places";

/** The space around the map that the bar, the search and the list cover, in pixels. */
export type Pad = { top: number; right: number; bottom: number; left: number };
/** Below this width the details stand at the bottom of the map and not beside the pin. */
export const SMALL = 700;

/** The middle of the way, not the nearest corner of it. */
export function middleOf(line: Line): Point {
  const i = Math.floor((line.length - 1) / 2), a = line[i]!, b = line.length % 2 ? a : line[i + 1]!;
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}
/** How far the middle of the free part lies from the middle of the map. */
export const shift = (p: Pad): [number, number] => [(p.left - p.right) / 2, (p.top - p.bottom) / 2];

const step = (...stops: number[]) => ["interpolate", ["linear"], ["zoom"], ...stops] as ExpressionSpecification;
export const LIVE = { roadwork: step(9, 3, 14, 8.5, 17, 11), edge: step(9, 5, 14, 12, 17, 15), halo: step(9, 9, 14, 18, 17, 23) };

export const back = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
const points = ({ p }: Shape) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2]! * 360 - 180, back(p[i * 2 + 1]!)]);
const feature = (k: string, type: "Polygon" | "LineString") => (s: Shape) => ({ type: "Feature" as const, properties: { k }, geometry: type === "Polygon" ? { type, coordinates: [points(s)] } : { type, coordinates: points(s) } }) as GeoJSON.Feature;

/** Up to this step of the zoom the map shows only the divisions, then the districts, and from `DISTRICT` on single roadworks. */
export const DIVISION = 7, DISTRICT = 9;
/** The names of the districts without a roadwork. Those with roadworks have their name below the pin. */
export function addDistricts(m: MapLibre, font: string[]) {
  m.addSource("districts", { type: "geojson", data: { type: "FeatureCollection", features: CITY_KEYS.map((c) => ({ type: "Feature" as const, properties: { id: c, name: CITIES[c].name }, geometry: { type: "Point" as const, coordinates: [...CITIES[c].center] } })) } });
  m.addLayer({ id: "district-name", type: "symbol", source: "districts", minzoom: DIVISION + 0.3, maxzoom: DISTRICT + 0.6, layout: { "text-field": ["get", "name"], "text-font": font, "text-size": 13 }, paint: { "text-color": "#66726a", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } });
}

/** Bangladesh in white, with its districts and main roads, from the same small file as the front page. The street map takes over from close by. */
export async function addCountry(m: MapLibre, alive: () => boolean) {
  const atlas = await loadAtlas().catch(() => null);
  if (!atlas || !alive() || !m.getLayer("park") || !m.getLayer("tunnel_motorway_casing") || m.getSource("country")) return;
  m.addSource("country", { type: "geojson", tolerance: 0.2, data: { type: "FeatureCollection", features: [
    ...atlas.bd.map(feature("bd", "Polygon")), ...atlas.dist.map(feature("dist", "LineString")), ...atlas.div.map(feature("div", "LineString")),
    ...atlas.road.map((r) => feature(r.c ? "small" : "main", "LineString")(r)),
  ] } });
  const only = (k: string) => ["==", ["get", "k"], k] as ExpressionSpecification;
  const line = (id: string, k: string, color: string, width: number, minzoom: number, maxzoom: number) =>
    m.addLayer({ id, type: "line", source: "country", minzoom, maxzoom, filter: only(k), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": width, "line-opacity": ["interpolate", ["linear"], ["zoom"], maxzoom - 1, 1, maxzoom, 0] } }, "tunnel_motorway_casing");
  m.addLayer({ id: "country", type: "fill", source: "country", filter: only("bd"), paint: { "fill-color": "#ffffff", "fill-antialias": false } }, "park");
  line("country-district", "dist", "#e6ebe7", 1, 0, 10.6);
  line("country-small", "small", "#e3e8e4", 0.8, 5.9, 10.6);
  line("country-main", "main", "#cdd5cf", 1.1, 0, 10.6);
  line("country-division", "div", "#a9b8ae", 1.4, 0, 10.6);
  line("country-edge", "bd", "#c3ccc5", 1, 0, 10.6);
}
