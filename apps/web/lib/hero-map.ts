/** The moving map behind the headline of the front page. React draws the pins and names, this places them and paints the roads. */
import { mapFile } from "./map-file";
import { boxOf, ink, mx, my, surface, trace, type Atlas, type Shape, type Spot } from "./atlas";
import { grower, growFrom, timeAt } from "./network";
import { CITIES, CITY_KEYS, DIVISION_KEYS, DIVISIONS, viewOf, type City, type Division, type Place } from "./places";

type Point = { x: number; y: number };
type Label = [string, number, number];
type Road = { name: string; p: Float64Array; at: Record<string, Point> };
/** Drawn streets, for the towns that have them. Everywhere else the main roads of the country show. */
export type Streets = Partial<Record<City, { roads: Road[]; main: Shape[]; minor: Shape[]; river: Shape[]; areas: Label[] }>>;
/** Without a roadwork it shows the whole place: the country, a division or a district. Without a chosen roadwork (`now` is -1) it is every roadwork of a district. */
export type Scene = { place: Place; city: City | null; road: string; lines: Float64Array[]; roadworks: Point[]; now: number; next: number };
export type RoadList = { city: City; road: string; spots: Spot[] };

function decode(steps: number[], from = 0) {
  const out = new Float64Array(steps.length - from);
  let x = 0, y = 0;
  for (let i = from; i < steps.length; i += 2) { x += steps[i]!; y += steps[i + 1]!; out[i - from] = mx(x / 1e5); out[i - from + 1] = my(y / 1e5); }
  return out;
}
const shape = (steps: number[], from: number): Shape => { const p = decode(steps, from); return { p, b: boxOf(p), w: steps[0] }; };

type Row = { id: City; roads: { n: string; p: number[]; at: Record<string, [number, number]> }[]; lines: number[][]; river: number[][]; areas: Label[] };
let loading: Promise<Streets> | undefined;
/** The streets of the biggest towns. Much smaller than the whole country, so the first map is there quickly. */
export function loadStreets(): Promise<Streets> {
  loading ??= fetch(mapFile("streets")).then((r) => { if (!r.ok) throw new Error("The map could not load"); return r.json(); }).then((rows: Row[]) => Object.fromEntries(rows.map((c) => [c.id, {
    roads: c.roads.map((r) => ({ name: r.n, p: decode(r.p), at: Object.fromEntries(Object.entries(r.at).map(([id, [x, y]]) => [id, { x: mx(x), y: my(y) }])) })),
    main: c.lines.filter((l) => !l[0]).map((l) => shape(l, 1)), minor: c.lines.filter((l) => l[0]).map((l) => shape(l, 1)), river: c.river.map((l) => shape(l, 1)),
    areas: c.areas.map(([n, x, y]): Label => [n, mx(x), my(y)]),
  }])) as Streets).catch((e) => { loading = undefined; throw e; });
  return loading;
}

/** The point of a road that is closest to a place. */
const nearest = (p: Float64Array, d: Point) => { let best = 0, least = 9; for (let i = 0; i < p.length; i += 2) { const q = Math.hypot(p[i]! - d.x, p[i + 1]! - d.y); if (q < least) { least = q; best = i; } } return best; };
/** A roadwork stands on its road. A new one that the file does not know goes to the closest point of the road. */
export function placeOn(streets: Streets, groups: RoadList[]): { lines: Float64Array[]; roadworks: Point[] } {
  const lines: Float64Array[] = [], roadworks: Point[] = [];
  for (const g of groups) {
    const road = streets[g.city]?.roads.find((r) => r.name === g.road);
    lines.push(road?.p ?? g.spots[0]!.p);
    for (const s of g.spots) { const i = road ? nearest(road.p, s) : 0; roadworks.push(road ? road.at[s.roadwork.id] ?? { x: road.p[i]!, y: road.p[i + 1]! } : s); }
  }
  return { lines, roadworks };
}

/** Further out than this the map shows divisions and districts, not single roadworks. */
const FAR = 10.2;
/** These names stand on the left of their dot, so none touch. */
export const WEST = new Set<Division>(["rajshahi", "khulna", "rangpur"]);
/** The names on the map, in this order: the divisions, then the districts. */
const DOTS = [...DIVISION_KEYS.map((d) => DIVISIONS[d].at), ...CITY_KEYS.map((c) => CITIES[c].center)].map(([x, y]) => ({ x: mx(x), y: my(y) }));
const WHOLE = DIVISION_KEYS.length;
const KNOWN = new Set([...CITY_KEYS.map((c) => CITIES[c].name), "Barisal", "Chittagong"]);

export function heroMap(hero: HTMLElement, streets: Streets) {
  const get = <T extends HTMLElement>(q: string) => hero.querySelector<T>(q)!;
  const canvas = get<HTMLCanvasElement>("canvas"), win = get(".win"), pins = get(".pins"), towns = get(".towns"), tag = get(".near"), sheet = get<HTMLCanvasElement>(".net");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** The colors of the map stand in landing.css, as --m-... */
  const css = getComputedStyle(hero), color = (n: string) => css.getPropertyValue(`--${n}`).trim();
  const C = { sea: color("m-sea"), edge: color("m-edge"), rim: color("m-rim"), around: color("m-around"), way: color("m-way"), ground: color("m-ground"), brand: color("brand"), tint: color("tint"), text: color("m-text"), ink: color("m-ink"), faint: color("m-faint") };
  type Eye = Point & { s: number };
  let scene: Scene | null = null, key = "", atlas: Atlas | null = null, view: Eye | null = null, want: Eye | null = null;
  let grown = 1, anim = 0, draw: ReturnType<typeof grower> | null = null, most = 0, reach: number[] = [], named = new Set<number>(), big: Shape[] = [], small: Shape[] = [], top = 0, label = [0, 0], family = "", moving = false, intro = 0, /** How far the roads have grown. Until the country is there, no name shows. */ sofar = -1, u = 1, out = 0, W = 0, H = 0, side = true, edge = 0, words = 0, solid: number[][] = [], wide: number[] = [];

  const zoom = () => (view ? Math.log2(view.s / 256 / u) : 99);
  /** The part of the first screen that is map, not words. */
  const inMap = (x: number, y: number) => (side ? x > edge : y > top - 20);
  const frameOf = () => { const r = win.getBoundingClientRect(), h = hero.getBoundingClientRect(); return { left: r.left - h.left, top: r.top - h.top, w: r.width, h: r.height }; };
  function target(): Eye {
    const r = frameOf(), b = boxOf(scene!.roadworks.flatMap((d) => [d.x, d.y])), least = 5.2e-5;
    const s = Math.min(r.w / Math.max((b[2] - b[0]) * 1.5, least), r.h / Math.max((b[3] - b[1]) * 1.95, least), 256 * 2 ** 14.9 * u);
    return { s, x: (b[0] + b[2]) / 2 - (r.left + r.w / 2 - W / 2) / s, y: (b[1] + b[3]) / 2 - (r.top + r.h / 2 - H / 2) / s };
  }
  function whole(): Eye {
    const r = frameOf(), a = mx(88), c = mx(92.7), b = my(26.65), e = my(20.55), top = side ? 84 * u : r.top, tall = side ? H - top - 28 * u : r.h;
    // Between the headline and the right side of the container.
    const from = side ? Math.max(edge, words) : r.left, to = side ? W - parseFloat(getComputedStyle(hero).paddingRight) : r.left + r.w;
    const s = Math.min((to - from) / (c - a), tall / (e - b)), middle = (from + to) / 2;
    return { s, x: (a + c) / 2 - (middle - W / 2) / s, y: (b + e) / 2 - (top + tall / 2 - H / 2) / s };
  }

  /** One division or district, as big as the free part of the map allows. */
  function area(): Eye {
    const r = frameOf(), b = boxOf(viewOf(scene!.place).flatMap(([x, y]) => [mx(x), my(y)])), s = Math.min((r.w * 1.12) / (b[2] - b[0]), (r.h * 1.12) / (b[3] - b[1]));
    return { s, x: (b[0] + b[2]) / 2 - (r.left + r.w / 2 - W / 2) / s, y: (b[1] + b[3]) / 2 - (r.top + r.h / 2 - H / 2) / s };
  }
  const goal = () => (scene!.roadworks.length ? target() : scene!.place === "all" ? whole() : area());

  function frame() {
    if (!view || !W || !scene) return;
    const S = surface(canvas, { width: W, height: H }, moving ? 1.25 : 2), { c } = S, { x: vx, y: vy, s } = view, v = { x: vx, y: vy, z: Math.log2(s / 256) };
    c.clearRect(0, 0, W, H);
    const z = zoom(), f = 1.6 ** (z - 14) * u, near = Math.max(0, Math.min(1, (z - 10) / 1.5)), mix = (a: number, b: number) => a + (b - a) * near;
    const at = (d: Point): [number, number] => [(d.x - vx) * s + W / 2, (d.y - vy) * s + H / 2];
    /** A part of a line. The last piece is cut off where `stop` says, so the line can grow. */
    const line = (p: ArrayLike<number>, stop = 1, from = 0, to = p.length) => {
      const x = (i: number) => (p[i]! - vx) * s + W / 2, y = (i: number) => (p[i + 1]! - vy) * s + H / 2, last = from + (to - from - 2) * stop;
      let i = from + 2;
      c.beginPath();
      c.moveTo(x(from), y(from));
      for (; i <= last; i += 2) c.lineTo(x(i), y(i));
      if (i < to) { const k = (last - i + 2) / 2; c.lineTo(x(i - 2) + (x(i) - x(i - 2)) * k, y(i - 2) + (y(i) - y(i - 2)) * k); }
    };

    const here = scene.city ? streets[scene.city] : null;
    const main = atlas ? big : here?.main ?? [], minor = atlas ? small : here?.minor ?? [], river = atlas ? atlas.river : here?.river ?? [];
    if (atlas) {
      c.fillStyle = C.sea; c.fillRect(0, 0, W, H);
      trace(S, v, atlas.land, true); c.fillStyle = C.around; c.fill();
      trace(S, v, atlas.bd, true); c.fillStyle = C.ground; c.fill(); if (z < 11) { ink(c, C.rim, 1.2 * u); trace(S, v, atlas.dist); ink(c, C.sea, u); trace(S, v, atlas.div); ink(c, C.rim, 1.1 * u); }
    }
    for (const w of new Set(river.map((r) => r.w))) { trace(S, v, river.filter((r) => r.w === w)); ink(c, C.sea, Math.max(1, (w ?? 1) * 5 * f)); }
    // The small roads only cost time while nobody can see them.
    if (z > 7.6) { c.globalAlpha = Math.min(1, z - 7.6); trace(S, v, minor); ink(c, C.edge, mix(0.9 * u, 6 * f + 3)); c.globalAlpha = 1; }
    if (!intro) { trace(S, v, main); ink(c, z < 10 ? C.rim : C.edge, mix(1.1 * u, 10 * f + 3)); }
    if (near) { trace(S, v, minor); ink(c, C.way, near * (6 * f + 1)); trace(S, v, main); ink(c, C.way, near * (10 * f + 1)); }

    // The roads with roadworks, then the stretch from the chosen roadwork to the next one.
    const now = scene.roadworks[scene.now], then = scene.roadworks[scene.next], busy = scene.roadworks.map(at), box: number[][] = [];
    for (const l of scene.lines) { line(l); ink(c, C.tint, 14 * f + 3 * u); }
    if (now) {
      const P = scene.lines[0]!, me = at(now), a = then ? nearest(P, now) : 0, b = then ? nearest(P, then) : P.length;
      if (then && a > b) { const back: number[] = []; for (let i = a; i >= b; i -= 2) back.push(P[i]!, P[i + 1]!); line(back, grown); } else line(P, grown, a, then ? b + 2 : b);
      ink(c, C.brand, Math.max(3 * u, 7 * f));

      // The next roadwork has a label, joined by a dotted line.
      const [tx, ty] = at(then ?? now), tw = label[0]!, th = label[1]!, gap = 56 * u, lo = side ? edge : 8, roomR = W - 8 - tx - tw, roomL = tx - lo - tw;
      let right = roomR >= gap || roomR >= roomL;
      if (right && then && me[0] > tx && Math.abs(me[1] - ty) < 60 * u && roomL > 24) right = false;
      const g = Math.max(20, Math.min(gap, right ? roomR : roomL)), bx = right ? tx + g : tx - g - tw;
      const seen = z > FAR && grown > 0.8 && inMap(tx, ty) && (!side || bx > edge - 8);
      tag.style.transform = `translate(${Math.round(bx)}px,${Math.round(ty - th / 2)}px)`;
      tag.style.opacity = seen ? "1" : "0";
      if (seen) { c.beginPath(); c.moveTo(tx + (right ? 14 : -14) * u, ty); c.lineTo(right ? bx : bx + tw, ty); c.setLineDash([0.1, 7 * u]); ink(c, C.ink, 2.5 * u); c.setLineDash([]); box.push([bx, ty - th / 2, tw, th]); }
    } else tag.style.opacity = "0";

    // Street names follow their road, area names lie flat. Neither covers a pin, a label or the card.
    const far = z <= FAR, clear = side ? 84 * u : top, dots = DOTS.map(at), left = (i: number) => i < WHOLE && WEST.has(DIVISION_KEYS[i]!);
    // Far out only the divisions have a name. Closer the districts take over, the busy ones first, and a name without room waits.
    const closer = z > out + 0.8, names0: number[][] = [], shown = new Set<number>();
    if (far) for (const i of rank) {
      if (i < WHOLE === closer) continue;
      const [x, y] = dots[i]!, w = wide[i]!, q = [x - (left(i) ? w - 14 * u : 14 * u), y - 13 * u, w, 26 * u];
      if (!inMap(x, y) || y < 60 * u || y > H || x > W || names0.some((o) => q[0]! < o[0]! + o[2]! && q[0]! + q[2]! > o[0]! && q[1]! < o[1]! + o[3]! && q[1]! + q[3]! > o[1]!)) continue;
      names0.push(q); shown.add(i);
    }
    const used = [...box, ...names0, ...solid, ...busy.map((q) => [q[0] - 30 * u, q[1] - 30 * u, 60 * u, 60 * u])];
    const size = Math.max(13, 14 * u);
    c.textAlign = "center"; c.textBaseline = "middle";
    const put = (name: string, x: number, y: number, angle: number, weight: number, tone: string) => {
      c.font = `${weight} ${size}px ${family}`;
      const w = c.measureText(name).width + 10, h = 20 * u, sin = Math.abs(Math.sin(angle)), cos = Math.abs(Math.cos(angle)), bw = w * cos + h * sin, bh = w * sin + h * cos, l = x - bw / 2, t = y - bh / 2;
      if (l < (side ? W / 2 + Math.min(W * 0.03, 43) : 4) || t < clear || t < 4 || l + bw > W - 4 || t + bh > H - 4 || used.some((q) => l < q[0]! + q[2]! && l + bw > q[0]! && t < q[1]! + q[3]! && t + bh > q[1]!)) return false;
      used.push([l, t, bw, bh]);
      c.save(); c.translate(x, y); c.rotate(angle); c.lineWidth = 5 * u; c.strokeStyle = C.ground; c.strokeText(name, 0, 0); c.fillStyle = tone; c.fillText(name, 0, 0); c.restore();
      return true;
    };
    const mine = scene.road;
    if (!far) for (const r of here ? [...here.roads].sort((a, b) => Number(b.name === mine) - Number(a.name === mine)) : []) {
      const p = r.p, n = p.length / 2;
      for (const q of [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6]) {
        const i = Math.max(1, Math.min(n - 2, Math.round(n * q))) * 2;
        if (i + 3 >= p.length) break;
        let angle = Math.atan2(p[i + 3]! - p[i - 1]!, p[i + 2]! - p[i - 2]!);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle < -Math.PI / 2) angle += Math.PI;
        const off = 17 * u + 6 * f, [x, y] = at({ x: p[i]!, y: p[i + 1]! });
        if (put(r.name, x + Math.sin(angle) * off, y - Math.cos(angle) * off, angle, 500, r.name === mine ? C.ink : C.text)) break;
      }
    }
    const names: Label[] = z > 10.8 ? (atlas ? atlas.area.map((t): Label => [t.n, t.x, t.y]) : here?.areas ?? []) : z > 7.4 && atlas ? atlas.town.filter((t) => !KNOWN.has(t.n)).map((t): Label => [t.n, t.x, t.y]) : [];
    for (const [name, x, y] of names) put(name, ...at({ x, y }), 0, 400, C.faint);

    [...pins.children].forEach((el, i) => { const q = busy[i]; if (!q) return; (el as HTMLElement).style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; el.toggleAttribute("data-hide", !inMap(...q) || (far && i !== scene!.now)); });
    named = shown;
    [...towns.children].forEach((el, i) => {
      // Names that stay hidden are not touched, so a step of the zoom only moves what is there.
      if (!shown.has(i)) return el.toggleAttribute("data-hide", true);
      const [x, y] = dots[i]!;
      (el as HTMLElement).style.transform = `translate(${(x - (left(i) ? wide[i]! - 28 * u : 0)).toFixed(1)}px,${y.toFixed(1)}px)`;
      el.toggleAttribute("data-hide", (reach[i] ?? 0) > sofar);
    });
  }

  /** Once, on the first visit: the main roads grow out of Dhaka to every division. Each frame adds only the new pieces to a second sheet, so it costs very little. */
  function grow() {
    const net = growFrom(big, [{ x: mx(CITIES.dhaka.center[0]), y: my(CITIES.dhaka.center[1]) }]);
    reach = DOTS.slice(0, WHOLE).map((d) => timeAt(net, d));
    draw = grower(net.lines); most = net.most;
    // Until the font is there the map can still move a little, so the roads wait for it.
    sofar = 0;
    intro = -1;
    void document.fonts.ready.then(() => { if (!gone && intro === -1) roll(); });
  }
  function roll() {
    const start = performance.now() + 300, S = surface(sheet, { width: W, height: H }, 1.5), names = [...towns.children];
    intro = requestAnimationFrame(function step(now) {
      const k = Math.max(0, Math.min(1, (now - start) / 2200)), to = most * 1.001 * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
      if (view && draw) { draw(S, { x: view.x, y: view.y, z: Math.log2(view.s / 256) }, to); ink(S.c, C.rim, 1.1 * u); }
      const before = sofar;
      sofar = to;
      // A name comes when the roads are there.
      reach.forEach((t, i) => { if (t > before && t <= to && named.has(i)) names[i]!.removeAttribute("data-hide"); });
      if (k < 1) intro = requestAnimationFrame(step); else ready();
    });
  }
  /** The growth is over, or somebody moved on before it was. The map itself has all roads now. */
  function ready() {
    if (!intro) return;
    cancelAnimationFrame(intro);
    intro = 0; sofar = Infinity; draw = null;
    frame();
    sheet.width = 0;
  }

  /** Moves the map to the chosen road, then draws the green stretch. */
  function go() {
    ready();
    cancelAnimationFrame(anim);
    want = null;
    if (!W) return;
    const to = goal(), from = view ?? to, start = performance.now(), far = Math.log(to.s) - Math.log(from.s);
    const ms = view ? Math.min(1900, 850 + 170 * Math.abs(far / Math.LN2)) : 0;
    if (calm) { view = to; grown = 1; return frame(); }
    const step = (t: number) => {
      const k = ms ? Math.max(0, Math.min(1, (t - start) / ms)) : 1, e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, j = scene!.now < 0 ? 1 : Math.max(0, Math.min(1, (t - start - ms * 0.6) / 1100));
      // The way across goes in step with the zoom.
      const s = from.s * Math.exp(far * e), g = Math.abs(far) < 0.02 ? e : (1 / s - 1 / from.s) / (1 / to.s - 1 / from.s);
      view = { s, x: from.x + (to.x - from.x) * g, y: from.y + (to.y - from.y) * g };
      grown = 1 - (1 - j) ** 3;
      moving = k < 1;
      frame();
      if (k < 1 || j < 1) anim = requestAnimationFrame(step);
    };
    view = from; grown = 0;
    frame();
    anim = requestAnimationFrame(step);
  }

  /** The wheel belongs to the page. It zooms, around the pointer, only when a place or a road is chosen, the page stands at its top, and the turn did not begin as scrolling. At both ends of the zoom the page scrolls on. */
  let turned = 0, scrolls = false;
  function wheel(e: WheelEvent) {
    const fresh = e.timeStamp - turned > 250;
    turned = e.timeStamp;
    if (fresh) scrolls = false;
    if (scrolls || !scene || (!scene.roadworks.length && scene.place === "all") || scrollY > 4) { scrolls = true; return; }
    if (!view || !e.deltaY || (e.target as HTMLElement).closest(".pick,.card")) return;
    const h = hero.getBoundingClientRect(), px = e.clientX - h.left, py = e.clientY - h.top;
    if (!inMap(px, py)) return;
    const all = whole(), now = want ?? view, d = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 5 : 1)));
    const s = Math.max(all.s, Math.min(goal().s * 6, now.s * Math.exp(-d * 0.003)));
    if (Math.abs(s / now.s - 1) < 1e-4) { if (e.ctrlKey) e.preventDefault(); else scrolls = true; return; }
    e.preventDefault();
    const dx = px - W / 2, dy = py - H / 2, first = !want;
    want = { s, x: now.x + dx / now.s - dx / s, y: now.y + dy / now.s - dy / s };
    // Far out, it settles on the whole country.
    if (d > 0) { const q = Math.max(0, 1 - Math.log(s / all.s) / Math.log(12)) ** 2; want.x += (all.x - want.x) * q; want.y += (all.y - want.y) * q; }
    if (calm) { view = want; want = null; return frame(); }
    if (!first) return;
    cancelAnimationFrame(anim);
    grown = 1;
    let last = performance.now();
    const step = (t: number) => {
      if (!want || !view) return;
      const k = 1 - Math.exp(-Math.max(0, t - last) / 90), a = want;
      last = t;
      const n = view.s * (a.s / view.s) ** k, f = Math.abs(1 / a.s - 1 / view.s) < 1e-15 ? 1 : (1 / n - 1 / view.s) / (1 / a.s - 1 / view.s);
      view = { s: n, x: view.x + (a.x - view.x) * f, y: view.y + (a.y - view.y) * f };
      if (Math.abs(a.s / n - 1) < 0.001) { view = a; want = null; }
      moving = Boolean(want);
      frame();
      if (want) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  let rank = DOTS.map((_, i) => i);
  const measure = () => { top = win.offsetTop; label = [tag.offsetWidth, tag.offsetHeight]; family = getComputedStyle(canvas).fontFamily; wide = [...towns.children].map((e) => (e as HTMLElement).offsetWidth); const roadworks = [...towns.children].map((e) => Number((e as HTMLElement).dataset.roadworks)); rank = DOTS.map((_, i) => i).sort((a, b) => roadworks[b]! - roadworks[a]! || a - b); const e = get(".card"); solid = [[e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]]; };
  function size() {
    const r = hero.getBoundingClientRect(), same = W === r.width && H === r.height;
    W = r.width; H = r.height;
    if (sized && sized !== `${W} ${H}`) ready();
    sized = `${W} ${H}`;
    side = getComputedStyle(win).position === "absolute";
    u = Math.max(1, get(".go").getBoundingClientRect().width / 52);
    edge = get(".pick").getBoundingClientRect().right - r.left + 16;
    words = get("h1").getBoundingClientRect().right - r.left + 24;
    hero.style.setProperty("--t", `${win.offsetTop}px`);
    measure();
    out = Math.log2(whole().s / 256 / u);
    if (!scene) return;
    if (!view) return go();
    if (same) return frame();
    cancelAnimationFrame(anim);
    want = null; grown = 1; moving = false; view = goal();
    frame();
  }
  let sized = "", gone = false;
  const watch = new ResizeObserver(size);
  watch.observe(hero);
  // The page can only scroll at full speed over the map while nobody listens to the wheel. So that starts when a place is chosen.
  const listen = () => { if (scene && (scene.roadworks.length || scene.place !== "all")) hero.addEventListener("wheel", wheel, { passive: false }); else hero.removeEventListener("wheel", wheel); };
  void document.fonts.ready.then(() => { if (!gone) { W = 0; size(); } });

  return {
    show(next: Scene, id: string) {
      const moved = id !== key;
      scene = next; key = id;
      listen();
      if (!W) return size();
      measure();
      if (moved) go(); else frame();
    },
    country(a: Atlas) {
      const first = !atlas && !calm && Boolean(view) && scene?.place === "all" && scrollY < H / 2 && !hero.dataset.seen;
      atlas = a;
      big = a.road.filter((g) => !g.c); small = a.road.filter((g) => g.c);
      hero.dataset.seen = "true";
      get(".map").toggleAttribute("data-in", first);
      if (first) grow(); else if (!intro) sofar = Infinity;
      frame();
    },
    /** Back to what is chosen, after somebody zoomed away. */
    back: go,
    /** From far away the map flies to another place. From close by it fades, and starts there. */
    flies: () => calm || !view || zoom() < FAR + 1,
    forget() { cancelAnimationFrame(anim); moving = false; want = view = null; },
    stop() { gone = true; cancelAnimationFrame(anim); cancelAnimationFrame(intro); watch.disconnect(); hero.removeEventListener("wheel", wheel); },
  };
}
