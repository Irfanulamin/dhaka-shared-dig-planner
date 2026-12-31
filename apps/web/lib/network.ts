/** The roads as one network that grows out of a town, road by road, until it has reached every corner. */
import { scale, type Shape, type Surface, type View } from "./atlas";

type Point = { x: number; y: number };
/** `t` says for every point of a road how far the growth has to go before it is there. */
export type Net = { lines: (Shape & { t: Float64Array })[]; most: number; /** The way over the roads from the start to the road point that is closest to a place. */ way: (to: Point) => Point[] };

/** Roads closer than about 250 m count as joined, because the drawing is simplified. */
const JOIN = 7e-6;

/** With `joined` everything grows from the start alone, and a road that cannot be reached is left out. */
export function growFrom(roads: Shape[], from: Point[], joined = false): Net {
  const first: number[] = [], xs: number[] = [], ys: number[] = [], line: number[] = [];
  roads.forEach(({ p }, n) => { first.push(xs.length); for (let i = 0; i < p.length; i += 2) { xs.push(p[i]!); ys.push(p[i + 1]!); line.push(n); } });
  const N = xs.length, cells = new Map<number, number[]>(), cell = (x: number, y: number) => Math.floor(x / JOIN) * 1e6 + Math.floor(y / JOIN);
  for (let i = 0; i < N; i++) { const k = cell(xs[i]!, ys[i]!), own = cells.get(k); if (own) own.push(i); else cells.set(k, [i]); }
  // A road that is joined to nothing still gets its turn, only later than the ones on the way.
  const t = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap: [number, number][] = [];
  const push = (d: number, i: number) => { let k = heap.push([d, i]) - 1; while (k) { const up = (k - 1) >> 1; if (heap[up]![0] <= d) break; heap[k] = heap[up]!; k = up; } heap[k] = [d, i]; };
  const pop = () => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++; if (heap[c]![0] >= last[0]) break; heap[k] = heap[c]!; k = c; } heap[k] = last; }
    return top;
  };
  let over = false;
  const closest = ({ x, y }: Point) => { let best = 0, least = Infinity; for (let i = 0; i < N; i++) { if (over && t[i] === Infinity) continue; const d = Math.hypot(xs[i]! - x, ys[i]! - y); if (d < least) { least = d; best = i; } } return best; };
  if (joined) for (const f of from) { const i = closest(f); t[i] = 0; push(0, i); }
  else for (let i = 0; i < N; i++) { t[i] = Math.min(...from.map((f) => Math.hypot(f.x - xs[i]!, f.y - ys[i]!))) * 1.7; push(t[i]!, i); }
  while (heap.length) {
    const [d, i] = pop();
    if (done[i]) continue;
    done[i] = 1;
    const reach = (j: number) => { if (done[j]) return; const n = d + Math.hypot(xs[i]! - xs[j]!, ys[i]! - ys[j]!); if (n < t[j]!) { t[j] = n; prev[j] = i; push(n, j); } };
    if (i && line[i - 1] === line[i]) reach(i - 1);
    if (i + 1 < N && line[i + 1] === line[i]) reach(i + 1);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of cells.get(cell(xs[i]! + a * JOIN, ys[i]! + b * JOIN)) ?? []) if (line[j] !== line[i]) reach(j);
  }
  over = true;
  const lines = roads.map((r, n) => ({ ...r, t: t.slice(first[n]!, first[n]! + r.p.length / 2) })).filter((l) => l.t[0]! < Infinity);
  const way = (to: Point) => { const out: Point[] = []; for (let i = closest(to); i >= 0; i = prev[i]!) out.push({ x: xs[i]!, y: ys[i]! }); return out.reverse(); };
  return { lines, most: t.reduce((a, b) => (b < Infinity ? Math.max(a, b) : a), 0), way };
}

/** When the growth reaches a place. */
export function timeAt(net: Net, { x, y }: Point) {
  let best = 0, least = 9;
  for (const { p, t } of net.lines) for (let i = 0; i < p.length; i += 2) { const d = Math.hypot(p[i]! - x, p[i + 1]! - y); if (d < least) { least = d; best = t[i / 2]!; } }
  return best;
}

/** The part of the network that was reached between `a` and `b`, as one path. */
export function traceNet({ c, w, h }: Surface, v: View, lines: Net["lines"], a: number, b: number) {
  const s = scale(v.z), ox = w / 2 - v.x * s, oy = h / 2 - v.y * s, m = 20;
  c.beginPath();
  for (const { p, t, b: box } of lines) {
    if (box[2] * s + ox < -m || box[0] * s + ox > w + m || box[3] * s + oy < -m || box[1] * s + oy > h + m) continue;
    let joined = false;
    for (let i = 0; i + 1 < t.length; i++) {
      const back = t[i]! > t[i + 1]!, n = back ? i + 1 : i, o = back ? i : i + 1, lo = t[n]!, hi = t[o]!;
      if (hi <= a || lo >= b) { joined = false; continue; }
      const k = hi - lo || 1, from = Math.max(0, (a - lo) / k), to = Math.min(1, (b - lo) / k), x = p[2 * n]!, y = p[2 * n + 1]!, dx = p[2 * o]! - x, dy = p[2 * o + 1]! - y;
      if (joined && !back && !from) c.lineTo((x + dx * to) * s + ox, (y + dy * to) * s + oy);
      else { c.moveTo((x + dx * from) * s + ox, (y + dy * from) * s + oy); c.lineTo((x + dx * to) * s + ox, (y + dy * to) * s + oy); }
      joined = !back && to === 1;
    }
  }
}

/** The light at the front of the growth: strongest at its head, gone behind it. */
export function glow(S: Surface, v: View, net: Net, at: number, long: number, color: string, width: number, strength = 1) {
  const PARTS = 5;
  S.c.strokeStyle = color;
  for (let i = 0; i < PARTS; i++) {
    traceNet(S, v, net.lines, at - (long * (PARTS - i)) / PARTS, at - (long * (PARTS - i - 1)) / PARTS);
    S.c.globalAlpha = strength * ((i + 1) / PARTS) ** 1.6;
    S.c.lineWidth = width * (0.7 + (0.3 * (i + 1)) / PARTS);
    S.c.stroke();
  }
  S.c.globalAlpha = 1;
}

/** Draws the growth piece by piece. Every call adds only what is new since the last one, so a frame costs next to nothing, however big the network is. */
export function grower(lines: Net["lines"]) {
  const parts: { lo: number; hi: number; x: number; y: number; dx: number; dy: number }[] = [];
  for (const { p, t } of lines) for (let i = 0; i + 1 < t.length; i++) {
    const n = t[i]! > t[i + 1]! ? i + 1 : i, o = n === i ? i + 1 : i;
    parts.push({ lo: t[n]!, hi: t[o]!, x: p[2 * n]!, y: p[2 * n + 1]!, dx: p[2 * o]! - p[2 * n]!, dy: p[2 * o + 1]! - p[2 * n + 1]! });
  }
  parts.sort((a, b) => a.lo - b.lo);
  let next = 0, before = 0, busy: typeof parts = [];
  return ({ c, w, h }: Surface, v: View, to: number) => {
    const s = scale(v.z), ox = w / 2 - v.x * s, oy = h / 2 - v.y * s;
    while (next < parts.length && parts[next]!.lo <= to) busy.push(parts[next++]!);
    c.beginPath();
    for (const q of busy) {
      const k = q.hi - q.lo || 1, a = Math.max(0, (before - q.lo) / k), b = Math.min(1, (to - q.lo) / k);
      c.moveTo((q.x + q.dx * a) * s + ox, (q.y + q.dy * a) * s + oy);
      c.lineTo((q.x + q.dx * b) * s + ox, (q.y + q.dy * b) * s + oy);
    }
    busy = busy.filter((q) => q.hi > to);
    before = to;
  };
}
