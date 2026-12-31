import type { Map as MapLibre } from "maplibre-gl";
import type { Line, Point } from "@/lib/core/types";

/** From this zoom on the map holds every road, also the small lanes. */
export const ROADS = 14;
const KINDS = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service", "track", "busway", "path"]);
/** Narrow lanes of old neighbourhoods are often saved as footpaths, so those count too. Stairs and the inside of buildings do not. */
export const LANES = ["path", "footway", "pedestrian", "cycleway", "bridleway"];
const CELL = 100, SAME = 1.6, TOUCH = 3;
type XY = [number, number];
type Piece = { a: XY; b: XY; /** Bridges and tunnels do not meet the road they cross. */ level: boolean; end: [boolean, boolean]; cost: number };

const LAT = 23.8, X = 111_320 * Math.cos((LAT * Math.PI) / 180), Y = 110_574;
const flat = ([lng, lat]: Point): XY => [lng * X, lat * Y];
const back = ([x, y]: XY): Point => [Number((x / X).toFixed(6)), Number((y / Y).toFixed(6))];
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const along = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; return l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; };
const on = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Leaves out points that change the line by less than this many metres. */
export function simplify(line: Line, metres: number): Line {
  const xy = line.map(flat), keep = new Set([0, line.length - 1]), todo: [number, number][] = [[0, line.length - 1]];
  while (todo.length) {
    const [from, to] = todo.pop()!;
    let far = metres, at = -1;
    for (let i = from + 1; i < to; i++) { const d = dist(xy[i]!, on(xy[from]!, xy[to]!, along(xy[i]!, xy[from]!, xy[to]!))); if (d > far) { far = d; at = i; } }
    if (at > 0) { keep.add(at); todo.push([from, at], [at, to]); }
  }
  return line.filter((_, i) => keep.has(i));
}

/** The roads of the map tiles seen so far. It finds the road under a press, and the way along the roads between two presses. */
export class Roads {
  private seen = new Set<string>();
  private cells = new Map<string, Piece[]>();

  /** Takes in the roads that the map has loaded. It costs next to nothing when they are known already. */
  read(m: MapLibre) {
    if (m.getZoom() < ROADS) return;
    for (const [source, s] of Object.entries(m.getStyle().sources)) {
      if (s.type !== "vector") continue;
      for (const f of m.querySourceFeatures(source, { sourceLayer: "transportation", validate: false })) {
        const kind = String(f.properties.class);
        if (!KINDS.has(kind) || (kind === "path" && !LANES.includes(String(f.properties.subclass)))) continue;
        const lines = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [];
        for (const line of lines) {
          const key = `${line[0]}|${line.at(-1)}|${line.length}`;
          if (line.length < 2 || this.seen.has(key)) continue;
          this.seen.add(key);
          const xy = line.map((p) => flat(p as Point));
          for (let i = 1; i < xy.length; i++) this.put({ a: xy[i - 1]!, b: xy[i]!, level: !f.properties.brunnel, end: [i === 1, i === xy.length - 1], cost: ["service", "track", "path"].includes(kind) ? 1.3 : 1 });
        }
      }
    }
  }
  get empty() { return !this.cells.size; }

  private put(p: Piece) {
    for (let x = Math.floor(Math.min(p.a[0], p.b[0]) / CELL); x <= Math.floor(Math.max(p.a[0], p.b[0]) / CELL); x++)
      for (let y = Math.floor(Math.min(p.a[1], p.b[1]) / CELL); y <= Math.floor(Math.max(p.a[1], p.b[1]) / CELL); y++) { const k = `${x},${y}`, list = this.cells.get(k); if (list) list.push(p); else this.cells.set(k, [p]); }
  }
  private around(from: XY, to: XY, room: number) {
    const found = new Set<Piece>();
    for (let x = Math.floor((Math.min(from[0], to[0]) - room) / CELL); x <= Math.floor((Math.max(from[0], to[0]) + room) / CELL); x++)
      for (let y = Math.floor((Math.min(from[1], to[1]) - room) / CELL); y <= Math.floor((Math.max(from[1], to[1]) + room) / CELL); y++) this.cells.get(`${x},${y}`)?.forEach((p) => found.add(p));
    return [...found];
  }

  /** The closest spot on a road, or nothing when no road is that near. */
  nearest(point: Point, metres: number): Point | null {
    const p = flat(point);
    let best = metres, at: XY | null = null;
    for (const s of this.around(p, p, metres)) { const q = on(s.a, s.b, along(p, s.a, s.b)), d = dist(p, q); if (d < best) { best = d; at = q; } }
    return at && back(at);
  }

  /** The shortest way along the roads, or nothing when the roads do not meet. */
  way(from: Point, to: Point): Line | null {
    const [start, goal] = [flat(from), flat(to)];
    const pieces = this.around(start, goal, 500);
    const nodes: XY[] = [], index = new Map<string, number[]>();
    // Points of two tiles differ a little, so points that nearly touch are one.
    const node = (p: XY) => {
      const cx = Math.floor(p[0] / SAME), cy = Math.floor(p[1] / SAME);
      for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const n of index.get(`${x},${y}`) ?? []) if (dist(nodes[n]!, p) <= SAME) return n;
      const k = `${cx},${cy}`;
      index.set(k, [...(index.get(k) ?? []), nodes.push(p) - 1]);
      return nodes.length - 1;
    };
    const cuts = new Map<Piece, [number, number][]>(pieces.map((s) => [s, [[0, node(s.a)], [1, node(s.b)]]]));
    const local = new Map<string, Piece[]>();
    for (const s of pieces) for (let x = Math.floor((Math.min(s.a[0], s.b[0]) - TOUCH) / 40); x <= Math.floor((Math.max(s.a[0], s.b[0]) + TOUCH) / 40); x++) for (let y = Math.floor((Math.min(s.a[1], s.b[1]) - TOUCH) / 40); y <= Math.floor((Math.max(s.a[1], s.b[1]) + TOUCH) / 40); y++) { const k = `${x},${y}`, l = local.get(k); if (l) l.push(s); else local.set(k, [s]); }
    const join = (p: XY, reach: number, skip?: Piece) => { const n = node(p); for (const s of local.get(`${Math.floor(p[0] / 40)},${Math.floor(p[1] / 40)}`) ?? []) { if (s === skip) continue; const t = along(p, s.a, s.b); if (dist(p, on(s.a, s.b, t)) <= reach) cuts.get(s)!.push([t, n]); } return n; };
    // A side road ends on the middle of another one. That is where they meet.
    for (const s of pieces) { if (s.end[0]) join(s.a, TOUCH, s); if (s.end[1]) join(s.b, TOUCH, s); }
    // Two roads can also cross without a shared point.
    for (const list of local.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const s = list[i]!, r = list[j]!;
      if (!s.level || !r.level) continue;
      const ax = s.b[0] - s.a[0], ay = s.b[1] - s.a[1], bx = r.b[0] - r.a[0], by = r.b[1] - r.a[1], det = ax * by - ay * bx;
      if (Math.abs(det) < 0.2 * Math.hypot(ax, ay) * Math.hypot(bx, by)) continue;
      const t = ((r.a[0] - s.a[0]) * by - (r.a[1] - s.a[1]) * bx) / det, u = ((r.a[0] - s.a[0]) * ay - (r.a[1] - s.a[1]) * ax) / det;
      if (t > 0 && t < 1 && u > 0 && u < 1) { const n = node(on(s.a, s.b, t)); cuts.get(s)!.push([t, n]); cuts.get(r)!.push([u, n]); }
    }
    const [first, last] = [join(start, SAME), join(goal, SAME)];
    const next: [number, number][][] = nodes.map(() => []);
    for (const [s, list] of cuts) {
      list.sort((p, q) => p[0] - q[0]);
      for (let i = 1; i < list.length; i++) { const [a, b] = [list[i - 1]![1], list[i]![1]]; if (a !== b) { const d = dist(nodes[a]!, nodes[b]!) * s.cost; next[a]!.push([b, d]); next[b]!.push([a, d]); } }
    }
    // Dijkstra with a small heap.
    const cost = new Float64Array(nodes.length).fill(Infinity), via = new Int32Array(nodes.length).fill(-1), heap: [number, number][] = [[0, first]];
    cost[first] = 0;
    const push = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const up = (i - 1) >> 1; if (heap[up]![0] <= v[0]) break; heap[i] = heap[up]!; i = up; } heap[i] = v; };
    const pop = () => { const top = heap[0]!, v = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++; if (heap[c]![0] >= v[0]) break; heap[i] = heap[c]!; i = c; } heap[i] = v; } return top; };
    while (heap.length) {
      const [d, n] = pop();
      if (n === last) break;
      if (d > cost[n]!) continue;
      for (const [to, w] of next[n]!) if (d + w < cost[to]!) { cost[to] = d + w; via[to] = n; push([d + w, to]); }
    }
    if (cost[last] === Infinity) return null;
    const path: Line = [];
    for (let n = last; n !== -1; n = via[n]!) path.unshift(back(nodes[n]!));
    path[0] = from; path[path.length - 1] = to;
    return simplify(path, 1);
  }
}
