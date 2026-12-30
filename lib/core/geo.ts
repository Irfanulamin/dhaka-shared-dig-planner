import type { Line, Point } from "./types";

/** Distances on a flat plane around the lines. Over a few kilometres the error is far below 1 m. */
type XY = [x: number, y: number];
const M_PER_DEG_LAT = 110_574;
const mPerDegLng = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);

const project = (line: Line, lat0: number): XY[] =>
  line.map(([lng, lat]) => [lng * mPerDegLng(lat0), lat * M_PER_DEG_LAT]);

const pointToSegment = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

const cross = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const segmentsCross = (a: XY, b: XY, c: XY, d: XY) =>
  cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

const segments = (line: XY[]) => line.slice(1).map((end, i) => [line[i]!, end] as const);

const pointToLine = (p: XY, line: XY[]) =>
  Math.min(...segments(line).map(([a, b]) => pointToSegment(p, a, b)));

export function lineLengthM(line: Line): number {
  const xy = project(line, line[0]![1]);
  return segments(xy).reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
}

export function lineDistanceM(a: Line, b: Line): number {
  const lat0 = a[0]![1];
  const pa = project(a, lat0);
  const pb = project(b, lat0);
  for (const [p, q] of segments(pa)) {
    for (const [r, s] of segments(pb)) if (segmentsCross(p, q, r, s)) return 0;
  }
  return Math.min(...pa.map((p) => pointToLine(p, pb)), ...pb.map((p) => pointToLine(p, pa)));
}

/** Metres of the shorter line that run within `withinM` of the other one, measured in 2 m steps. */
export function sharedLengthM(a: Line, b: Line, withinM: number): number {
  const [short, long] = lineLengthM(a) <= lineLengthM(b) ? [a, b] : [b, a];
  const lat0 = short[0]![1];
  const other = project(long, lat0);
  let shared = 0;
  for (const [p, q] of segments(project(short, lat0))) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const steps = Math.max(1, Math.ceil(len / 2));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      if (pointToLine([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], other) <= withinM) {
        shared += len / steps;
      }
    }
  }
  return Math.round(shared);
}

export type Box = { minLng: number; minLat: number; maxLng: number; maxLat: number };

export function boxOf(line: Line, marginM = 0): Box {
  const lngs = line.map((p) => p[0]);
  const lats = line.map((p) => p[1]);
  const dLat = marginM / M_PER_DEG_LAT;
  const dLng = marginM / mPerDegLng(lats[0]!);
  return {
    minLng: Math.min(...lngs) - dLng, maxLng: Math.max(...lngs) + dLng,
    minLat: Math.min(...lats) - dLat, maxLat: Math.max(...lats) + dLat,
  };
}

export const DHAKA: Box = { minLng: 90.3, minLat: 23.66, maxLng: 90.52, maxLat: 23.92 };
export const insideDhaka = (line: Line) =>
  line.every(([lng, lat]: Point) =>
    lng >= DHAKA.minLng && lng <= DHAKA.maxLng && lat >= DHAKA.minLat && lat <= DHAKA.maxLat);
