/** Our own light map: borders, rivers and main roads from one small file, drawn on a canvas. No tiles, so nothing loads while it moves. */
import { mapFile } from "./map-file";
import { DISTRICTS, DIVISION_KEYS, type City, type Division } from "./places";
import { toneOf, type Tone } from "./store";
import type { Roadwork } from "./sample/data";

type Box = [number, number, number, number];
export type Shape = { p: Float64Array; b: Box; w?: number; c?: number };
type Outline = Shape & { n: Division };
type Name = { n: string; x: number; y: number };
export type Atlas = { land: Shape[]; bd: Shape[]; dist: Shape[]; /** The borders between divisions. */ div: Shape[]; /** Each division as one closed shape. */ shape: Outline[]; river: Shape[]; road: Shape[]; /** The small roads that join loose pieces of the main roads and every district town. */ link: Shape[]; town: Name[]; area: Name[] };
export type Spot = Shape & { roadwork: Roadwork; tone: Tone; x: number; y: number };
/** The middle of the map between 0 and 1, and the zoom. */
export type View = { x: number; y: number; z: number };
export type Surface = { c: CanvasRenderingContext2D; w: number; h: number };

export const mx = (lng: number) => (lng + 180) / 360;
export const my = (lat: number) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
export const scale = (z: number) => 256 * 2 ** z;

export function boxOf(p: ArrayLike<number>): Box {
  const b: Box = [9, 9, -9, -9];
  for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]!); b[2] = Math.max(b[2], p[i]!); b[1] = Math.min(b[1], p[i + 1]!); b[3] = Math.max(b[3], p[i + 1]!); }
  return b;
}
/** The file keeps only the steps between two points, which makes it much smaller. */
function decode(steps: number[]) {
  const out = new Float64Array(steps.length);
  let x = 0, y = 0;
  for (let i = 0; i < steps.length; i += 2) { x += steps[i]!; y += steps[i + 1]!; out[i] = mx(x / 1e5); out[i + 1] = my(y / 1e5); }
  return out;
}

let loading: Promise<Atlas> | undefined;
export function loadAtlas(): Promise<Atlas> {
  loading ??= fetch(mapFile("atlas")).then((r) => { if (!r.ok) throw new Error("The map could not load"); return r.json(); }).then((rows: { k: keyof Atlas; p?: number[]; w?: number; c?: number; n?: string; x?: number; y?: number }[]) => {
    const atlas: Atlas = { land: [], bd: [], dist: [], div: [], shape: [], river: [], road: [], link: [], town: [], area: [] };
    for (const g of rows) {
      if (g.p) { const p = decode(g.p); (atlas[g.k] as Shape[]).push({ p, b: boxOf(p), w: g.w, c: g.c, ...(g.k === "shape" ? { n: g.n } : {}) }); }
      else (atlas[g.k] as Name[]).push({ n: g.n!, x: mx(g.x!), y: my(g.y!) });
    }
    return atlas;
  }).catch((e) => { loading = undefined; throw e; });
  return loading;
}

export function spotOf(roadwork: Roadwork): Spot {
  const p = new Float64Array(roadwork.line.flatMap(([lng, lat]) => [mx(lng), my(lat)]));
  const points = p.length / 2, i = Math.floor((points - 1) / 2) * 2, j = points % 2 ? i : i + 2;
  return { roadwork, tone: toneOf(roadwork), p, b: boxOf(p), x: (p[i]! + p[j]!) / 2, y: (p[i + 1]! + p[j + 1]!) / 2 };
}
/** Give it the size when it is known, so a moving map never has to measure the page. */
export function surface(canvas: HTMLCanvasElement, size?: { width: number; height: number }, sharp = 2): Surface {
  const { width: w, height: h } = size ?? canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, sharp);
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  const c = canvas.getContext("2d")!;
  c.setTransform(d, 0, 0, d, 0, 0);
  c.lineJoin = c.lineCap = "round";
  return { c, w, h };
}
export function trace({ c, w, h }: Surface, v: View, shapes: Shape[], close = false) {
  const s = scale(v.z), ox = w / 2 - v.x * s, oy = h / 2 - v.y * s, m = 20;
  c.beginPath();
  for (const { p, b } of shapes) {
    // What is outside the picture is not drawn.
    if (b[2] * s + ox < -m || b[0] * s + ox > w + m || b[3] * s + oy < -m || b[1] * s + oy > h + m) continue;
    c.moveTo(p[0]! * s + ox, p[1]! * s + oy);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]! * s + ox, p[i + 1]! * s + oy);
    if (close) c.closePath();
  }
}
export const ink = (c: CanvasRenderingContext2D, color: string, width: number) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(); };

/** The frame around the country, and where a place stands in it, in parts of 1. */
export const FRAME: Box = [mx(88), my(26.65), mx(92.7), my(20.55)];
export const inFrame = ([lng, lat]: readonly [number, number]) => ({ x: (mx(lng) - FRAME[0]) / (FRAME[2] - FRAME[0]), y: (my(lat) - FRAME[1]) / (FRAME[3] - FRAME[1]) });
/** The whole country. `level` says how much a district is chosen, from 0 to 1, so a choice can fade in. Its roadworks turn green, and so does its division, a little more with every district. */
export function drawAreas(canvas: HTMLCanvasElement, atlas: Atlas, level: (city: City) => number, spots: { x: number; y: number; city: City }[]) {
  const S = surface(canvas), { c, w, h } = S;
  if (!w || !h) return;
  const s = Math.min(w / (FRAME[2] - FRAME[0]), h / (FRAME[3] - FRAME[1])), v = { x: (FRAME[0] + FRAME[2]) / 2, y: (FRAME[1] + FRAME[3]) / 2, z: Math.log2(s / 256) };
  c.clearRect(0, 0, w, h);
  trace(S, v, atlas.shape, true); c.fillStyle = "#f3f6f3"; c.fill();
  for (const d of DIVISION_KEYS) {
    const sum = DISTRICTS[d].reduce((n, x) => n + level(x), 0);
    if (!sum) continue;
    trace(S, v, atlas.shape.filter((o) => o.n === d), true); c.globalAlpha = 0.4 * Math.min(1, sum) + (0.6 * sum) / DISTRICTS[d].length; c.fillStyle = "#bfe6b9"; c.fill();
  }
  c.globalAlpha = 1;
  trace(S, v, atlas.dist); ink(c, "#dfe5e0", 0.8);
  trace(S, v, atlas.div); ink(c, "#8fa096", 1.1);
  trace(S, v, atlas.bd); ink(c, "#8fa096", 1.1);
  for (const on of [false, true]) for (const o of spots) {
    const k = on ? level(o.city) : 1;
    if (!k) continue;
    c.beginPath(); c.arc((o.x - v.x) * s + w / 2, (o.y - v.y) * s + h / 2, on ? 2 + 0.6 * k : 2, 0, 7); c.globalAlpha = k; c.fillStyle = on ? "#326c3a" : "#b9c4bc"; c.fill();
  }
  c.globalAlpha = 1;
}
