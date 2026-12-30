/** Our own light map: borders, rivers and main roads from one small file, drawn on a canvas. No tiles, so nothing loads while it moves. */
import type { City } from "./places";
import { toneOf, type Tone } from "./store";
import type { Dig } from "./sample/data";

type Box = [number, number, number, number];
export type Shape = { p: Float64Array; b: Box; w?: number; c?: number };
type Name = { n: string; x: number; y: number };
export type Atlas = { land: Shape[]; bd: Shape[]; dist: Shape[]; river: Shape[]; road: Shape[]; town: Name[]; area: Name[] };
export type Spot = Shape & { dig: Dig; tone: Tone; x: number; y: number };
/** The middle of the map between 0 and 1, and the zoom. */
export type View = { x: number; y: number; z: number };
export type Surface = { c: CanvasRenderingContext2D; w: number; h: number };
export type Pad = { l: number; t: number; r: number; b: number };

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
  loading ??= fetch("/atlas.json").then((r) => { if (!r.ok) throw new Error("The map could not load"); return r.json(); }).then((rows: { k: keyof Atlas; p?: number[]; w?: number; c?: number; n?: string; x?: number; y?: number }[]) => {
    const atlas: Atlas = { land: [], bd: [], dist: [], river: [], road: [], town: [], area: [] };
    for (const g of rows) {
      if (g.p) { const p = decode(g.p); (atlas[g.k] as Shape[]).push({ p, b: boxOf(p), w: g.w, c: g.c }); }
      else (atlas[g.k] as Name[]).push({ n: g.n!, x: mx(g.x!), y: my(g.y!) });
    }
    return atlas;
  }).catch((e) => { loading = undefined; throw e; });
  return loading;
}

export function spotOf(dig: Dig): Spot {
  const p = new Float64Array(dig.line.flatMap(([lng, lat]) => [mx(lng), my(lat)]));
  const points = p.length / 2, i = Math.floor((points - 1) / 2) * 2, j = points % 2 ? i : i + 2;
  return { dig, tone: toneOf(dig), p, b: boxOf(p), x: (p[i]! + p[j]!) / 2, y: (p[i + 1]! + p[j + 1]!) / 2 };
}
export const COUNTRY: Box = [mx(88.02), my(26.62), mx(92.68), my(20.6)];
export const around = (spots: Spot[]): Box => (spots.length ? boxOf(spots.flatMap((s) => [s.x, s.y])) : COUNTRY);
/** Center and zoom of the small drawing of each city. */
export const DRAWN: Record<City, [number, number, number]> = {
  dhaka: [90.398, 23.782, 11.55], chattogram: [91.806, 22.349, 11.1], sylhet: [91.872, 24.894, 11.8], rajshahi: [88.605, 24.383, 11.6], khulna: [89.548, 22.83, 11.3],
  barishal: [90.358, 22.703, 12.2], rangpur: [89.248, 25.752, 11.9], mymensingh: [90.408, 24.752, 11.9], coxsbazar: [91.99, 21.42, 11.7],
};

export function fitBox(b: Box, size: { w: number; h: number }, pad: Pad, most = 14.2): View {
  const w = Math.max(80, size.w - pad.l - pad.r), h = Math.max(80, size.h - pad.t - pad.b);
  const z = Math.min(most, Math.log2(Math.min(w / Math.max(b[2] - b[0], 1e-9), h / Math.max(b[3] - b[1], 1e-9)) / 256)), s = scale(z);
  return { z, x: (b[0] + b[2]) / 2 - (pad.l + w / 2 - size.w / 2) / s, y: (b[1] + b[3]) / 2 - (pad.t + h / 2 - size.h / 2) / s };
}

export function surface(canvas: HTMLCanvasElement): Surface {
  const { width: w, height: h } = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  const c = canvas.getContext("2d")!;
  c.setTransform(d, 0, 0, d, 0, 0);
  c.lineJoin = c.lineCap = "round";
  return { c, w, h };
}
function trace({ c, w, h }: Surface, v: View, shapes: Shape[], close = false) {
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
const ink = (c: CanvasRenderingContext2D, color: string, width: number) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(); };

/** The whole country as one raised shape with its main roads. `grow` is how far the roads have come from Dhaka, from 0 to 1. */
export function drawCountry(S: Surface, v: View, atlas: Atlas | null, grow: number) {
  const { c, w, h } = S, s = scale(v.z);
  c.clearRect(0, 0, w, h);
  if (!atlas) return;
  trace(S, v, atlas.bd, true);
  c.save();
  c.fillStyle = "#fff";
  const d = c.getTransform().a;
  for (const [y, blur, dark] of [[2, 4, 0.1], [14, 30, 0.1], [36, 80, 0.12]] as const) { c.shadowColor = `rgba(22,64,44,${dark})`; c.shadowOffsetY = y * d; c.shadowBlur = blur * d; c.fill(); }
  c.restore();
  c.save();
  c.clip();
  trace(S, v, atlas.river); ink(c, "#DCEBE3", 1.6);
  trace(S, v, atlas.dist); ink(c, "#EAF0EB", 1);
  const x = (mx(90.396) - v.x) * s + w / 2, y = (my(23.782) - v.y) * s + h / 2;
  c.beginPath(); c.arc(x, y, Math.max(0, grow) * REACH * s, 0, 7); c.clip();
  trace(S, v, atlas.road.filter((g) => g.c)); ink(c, "#CDEBC7", 1);
  trace(S, v, atlas.road.filter((g) => !g.c)); ink(c, "#5CC34B", 1.8);
  c.restore();
}
/** From Dhaka to the farthest corner of the country, on the map between 0 and 1. */
export const REACH = 0.0105;
export const fromDhaka = (s: { x: number; y: number }) => Math.hypot(s.x - mx(90.396), s.y - my(23.782)) / REACH;

export function drawBase(S: Surface, v: View, atlas: Atlas | null) {
  const { c } = S, z = v.z;
  c.fillStyle = "#E6EDE8";
  c.fillRect(0, 0, S.w, S.h);
  if (!atlas) return;
  trace(S, v, atlas.land, true); c.fillStyle = "#F1F4F1"; c.fill();
  trace(S, v, atlas.bd, true); c.fillStyle = "#fff"; c.fill(); ink(c, "#C3CCC5", 1);
  if (z < 11) { trace(S, v, atlas.dist); ink(c, "#E6EBE7", 1); }
  for (const r of [3, 5, 6, 8, 10]) { trace(S, v, atlas.river.filter((g) => g.w === r)); ink(c, "#DCE7E1", Math.max(1, (r - 1) * 0.55 * 1.55 ** (z - 7))); }
  const k = Math.max(0, z - 9), near = z > 10;
  if (z > 6.9) { trace(S, v, atlas.road.filter((g) => g.c)); ink(c, near ? "#CBD4CD" : "#E3E8E4", near ? 1.6 + k * 1.25 : 0.8); if (near) ink(c, "#fff", Math.max(0.4, k * 1.25)); }
  trace(S, v, atlas.road.filter((g) => !g.c)); ink(c, near ? "#BCC7BF" : "#CDD5CF", near ? 2.2 + k * 1.6 : 1.1); if (near) ink(c, "#fff", Math.max(0.6, k * 1.6));
}
export function drawNames({ c, w, h }: Surface, v: View, atlas: Atlas | null, skip: { px: number; py: number }[]) {
  const s = scale(v.z), put: [number, number, number][] = [], names = !atlas ? [] : v.z > 10.6 ? atlas.area : v.z > 7.6 ? atlas.town : [];
  c.font = `${v.z > 10.6 ? 500 : 400} 13px ${getComputedStyle(c.canvas).fontFamily}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const t of names) {
    const x = (t.x - v.x) * s + w / 2, y = (t.y - v.y) * s + h / 2;
    if (x < 0 || y < 0 || x > w || y > h) continue;
    const r = c.measureText(t.n).width / 2 + 8;
    if (put.some((q) => Math.abs(q[0] - x) < q[2] + r && Math.abs(q[1] - y) < 20) || skip.some((q) => Math.abs(q.px - x) < 30 + r && Math.abs(q.py - y) < 34)) continue;
    put.push([x, y, r]);
    c.lineWidth = 4; c.strokeStyle = "#fff"; c.strokeText(t.n, x, y); c.fillStyle = "#6B756E"; c.fillText(t.n, x, y);
  }
}
/** The colors of the site, so late is the same red here and in every table. */
export const toneInk = () => { const css = getComputedStyle(document.documentElement); return (t: Tone) => css.getPropertyValue(t === "waiting" ? "--muted" : `--${t}`).trim(); };
export function drawDigs(S: Surface, v: View, spots: Spot[], width: number, color: string | ((t: Tone) => string)) {
  for (const s of spots) { trace(S, v, [s]); ink(S.c, typeof color === "string" ? color : color(s.tone), width); }
}

/** The road itself, with this dig marked on it. */
export function drawRoad(canvas: HTMLCanvasElement, atlas: Atlas, spot: Spot, same: Spot[]) {
  const S = surface(canvas), { c } = S, v = { x: spot.x - 26 / scale(14.4), y: spot.y, z: 14.4 };
  c.fillStyle = "#ECEFEC"; c.fillRect(0, 0, S.w, S.h);
  trace(S, v, atlas.road); ink(c, "#fff", 12);
  trace(S, v, same); ink(c, "#fff", 20);
  trace(S, v, [spot]); ink(c, "#16402C", 20); ink(c, "#71D561", 14);
  c.setLineDash([7, 8]); c.lineCap = "butt"; ink(c, "#16402C", 2); c.setLineDash([]);
}
export function drawCity(canvas: HTMLCanvasElement, atlas: Atlas, city: City, spots: Spot[], big: boolean) {
  const S = surface(canvas), [lng, lat, zoom] = DRAWN[city];
  if (!S.w) return;
  const v = { x: mx(lng), y: my(lat), z: zoom + Math.log2(Math.max(0.6, S.h / (big ? 350 : 156))) };
  S.c.clearRect(0, 0, S.w, S.h);
  trace(S, v, atlas.road.filter((g) => g.c)); ink(S.c, "#B9C4BC", big ? 1.6 : 1.3);
  trace(S, v, atlas.road.filter((g) => !g.c)); ink(S.c, "#7F8A82", big ? 2.4 : 1.8);
  drawDigs(S, v, spots, big ? 11 : 9, "#71D561");
  drawDigs(S, v, spots, big ? 3.5 : 3, "#16402C");
}
export function drawPhone(canvas: HTMLCanvasElement, atlas: Atlas, spots: Spot[]) {
  const S = surface(canvas), v = { x: mx(90.375), y: my(23.766), z: 12.6 };
  if (!S.w) return;
  drawBase(S, v, atlas);
  drawDigs(S, v, spots, 7, toneInk());
}
