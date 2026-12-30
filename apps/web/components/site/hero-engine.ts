import { around, COUNTRY, drawBase, drawCountry, fromDhaka, drawDigs, drawNames, fitBox, mx, my, scale, surface, toneInk, type Atlas, type Pad, type Spot, type View } from "@/lib/atlas";
import type { Tone } from "@/lib/store";

export type Group = { spots: Spot[]; px: number; py: number };
const WIDE = 1040;
/** Below this zoom the whole country shows, with one label for each city. */
export const NEAR = 9;

/** Moves and draws the map of the front page. React only hears about it when the marks on the map change, never while it moves. */
export class HeroEngine {
  view: View = { x: mx(90.35), y: my(23.7), z: 6.5 };
  /** True right after a drag, so its end is not taken for a click. */
  moved = false;
  private size = { w: 1, h: 1 };
  private atlas: Atlas | null = null;
  private shown: Spot[] = [];
  private chosen: Spot | null = null;
  private groups: Group[] = [];
  private key = "";
  private touched = false;
  /** How far the roads have grown out of Dhaka. */
  private grow = 0;
  private growing = 0;
  private waiting = 0;
  private flying = 0;
  private readonly off = new AbortController();
  private readonly watch: ResizeObserver;
  private readonly ink: (t: Tone) => string = toneInk();
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private readonly stage: HTMLElement, private readonly canvas: HTMLCanvasElement, private readonly pins: HTMLElement, private readonly onGroups: (g: Group[]) => void, private readonly onHint: () => void) {
    this.listen();
    this.watch = new ResizeObserver(() => { this.measure(); if (!this.touched) this.view = this.home(); this.paint(); });
    this.watch.observe(stage);
  }
  destroy() { this.off.abort(); this.watch.disconnect(); cancelAnimationFrame(this.waiting); cancelAnimationFrame(this.flying); cancelAnimationFrame(this.growing); }

  /** The country stands still, and its roads grow out of Dhaka until they have reached every city. */
  setAtlas(atlas: Atlas) {
    this.atlas = atlas;
    if (this.calm) { this.grow = 1.2; return this.paint(); }
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 2600);
      this.grow = 1.2 * (1 - (1 - k) ** 2.2);
      this.paint();
      if (k < 1) this.growing = requestAnimationFrame(step);
    };
    this.growing = requestAnimationFrame(step);
  }
  show(spots: Spot[], move: "all" | "found" | false) {
    this.shown = spots;
    if (move) this.fly(move === "found" && spots.length ? this.fit(around(spots), 13.4) : this.home());
    else this.paint();
  }
  choose(spot: Spot | null, move: boolean) {
    this.chosen = spot;
    if (!spot || !move) return this.paint();
    const pad = this.pad();
    if (innerWidth <= 700) pad.b = 270; else if (innerWidth > WIDE) pad.r = 340;
    this.fly(fitBox([spot.x, spot.y, spot.x, spot.y], this.size, pad, Math.max(13.4, Math.min(this.view.z, 14.4))));
  }
  /** Goes closer, so the digs come apart. False when they are already as far apart as they get. */
  open(group: Group) {
    const to = this.fit(around(group.spots), this.view.z < NEAR ? 13.4 : 15);
    if (to.z < this.view.z + 0.3) return false;
    this.fly(to);
    return true;
  }
  zoom(by: number) { const p = this.pad(); this.fly(this.zoomAt(this.view.z + by, (p.l + this.size.w - p.r) / 2, (p.t + this.size.h - p.b) / 2), 300); }
  everything() { this.fly(this.home()); }

  private measure() { this.size = { w: this.stage.clientWidth, h: this.stage.clientHeight }; }
  private home() { return this.fit(COUNTRY); }
  private fit(box: typeof COUNTRY, most = 14.2) { return fitBox(box, this.size, this.pad(), most); }
  /** The part of the map that the title and the search cover. */
  private pad(): Pad {
    if (innerWidth <= WIDE) return { l: 40, t: 36, r: 48, b: 44 };
    const s = this.stage.getBoundingClientRect(), hero = this.stage.parentElement!;
    const find = hero.querySelector(".found")!.getBoundingClientRect();
    return { l: 90, t: find.bottom - s.top - 6, r: 90, b: 44 };
  }
  private fly(to: View, ms = Math.min(1700, 600 + Math.abs(to.z - this.view.z) * 190)) {
    cancelAnimationFrame(this.flying);
    this.touched = true;
    if (this.calm) { this.view = to; return this.paint(); }
    const from = { ...this.view }, start = performance.now(), dz = to.z - from.z;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, z = from.z + dz * e;
      // The way goes in step with the zoom, so the goal does not swing past.
      const f = Math.abs(dz) < 0.01 ? e : (2 ** -from.z - 2 ** -z) / (2 ** -from.z - 2 ** -to.z);
      this.view = { z, x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
      this.paint();
      if (k < 1) this.flying = requestAnimationFrame(step);
    };
    this.flying = requestAnimationFrame(step);
  }
  paint() { this.waiting ||= requestAnimationFrame(() => { this.waiting = 0; this.frame(); }); }

  private frame() {
    if (!this.stage.offsetWidth) return;
    const S = surface(this.canvas), v = this.view, s = scale(v.z);
    this.size = { w: S.w, h: S.h };
    const near = v.z >= NEAR;
    this.stage.toggleAttribute("data-near", near);
    if (near) drawBase(S, v, this.atlas); else drawCountry(S, v, this.atlas, this.grow);
    if (near) {
      drawDigs(S, v, this.shown, 7 + (v.z - 9) * 1.6, "#fff");
      drawDigs(S, v, this.shown, 3 + (v.z - 9) * 1.1, this.ink);
      if (this.chosen) { drawDigs(S, v, [this.chosen], 9 + (v.z - 9) * 1.6, "rgba(113,213,97,.55)"); drawDigs(S, v, [this.chosen], 3 + (v.z - 9) * 1.1, this.ink); }
    }
    const groups: Group[] = [];
    for (const spot of this.shown) {
      const x = (spot.x - v.x) * s + S.w / 2, y = (spot.y - v.y) * s + S.h / 2, same = groups.find((g) => (near ? Math.hypot(g.px - x, g.py - y) < 14 : g.spots[0]!.dig.city === spot.dig.city));
      if (!same) { groups.push({ spots: [spot], px: x, py: y }); continue; }
      same.spots.push(spot);
      same.px += (x - same.px) / same.spots.length;
      same.py += (y - same.py) / same.spots.length;
    }
    if (near) drawNames(S, v, this.atlas, groups);
    this.groups = groups;
    const key = groups.map((g) => g.spots.map((d) => d.dig.id).join()).join("|") + near;
    // New marks get their place right after React has made them, in place().
    if (key !== this.key) { this.key = key; this.onGroups(groups); } else this.place();
  }

  /** Puts the marks and the open window where the map is now. */
  place() {
    const { w, h } = this.size, wide = innerWidth > WIDE, pad = this.pad();
    [...this.pins.children].forEach((el, i) => {
      const g = this.groups[i];
      if (!g || !(el instanceof HTMLElement)) return;
      el.style.transform = `translate(${g.px.toFixed(1)}px,${g.py.toFixed(1)}px)`;
      // Nothing stands behind the title and the search.
      el.style.visibility = wide && g.py < pad.t - 4 ? "hidden" : "";
      // A city gets its label when the roads have reached it.
      el.classList.toggle("wait", this.view.z < NEAR && fromDhaka(g.spots[0]!) > this.grow);
    });
    const pop = this.stage.querySelector<HTMLElement>(".pop"), g = this.groups.find((x) => this.chosen && x.spots.includes(this.chosen));
    if (!pop) return;
    if (!g) { pop.style.visibility = "hidden"; return; }
    const pw = pop.offsetWidth, ph = pop.offsetHeight, { px: x, py: y } = g;
    const far = wide && this.view.z < 8 && x + 176 + pw < w - 76, off = far ? 176 : 38;
    pop.style.visibility = innerWidth <= 700 || (x > pad.l - 40 && x < w + 10 && y > 0 && y < h) ? "" : "hidden";
    const side = x + off + pw < w - 16 ? "r" : x - off - pw > pad.l - 40 ? "l" : "t";
    const left = side === "r" ? x + off : side === "l" ? x - off - pw : x - pw / 2;
    let top = side === "t" ? y - ph - 34 : y - ph * 0.62;
    if (side !== "t") {
      top = Math.min(h - ph - 16, Math.max(wide ? pad.t - 8 : 12, top));
      pop.style.setProperty("--ay", `${Math.max(24, Math.min(ph - 24, y - top))}px`);
    }
    if (far) { const c = this.canvas.getContext("2d")!; c.beginPath(); c.moveTo(x + 26, y); c.lineTo(x + off - 4, y); c.setLineDash([5, 6]); c.strokeStyle = "#101814"; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
    pop.dataset.s = side;
    pop.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
  }

  private zoomAt(to: number, x: number, y: number): View {
    const z = Math.max(5.6, Math.min(16, to)), a = scale(this.view.z), b = scale(z), dx = x - this.size.w / 2, dy = y - this.size.h / 2;
    return { z, x: this.view.x + dx / a - dx / b, y: this.view.y + dy / a - dy / b };
  }
  private shift(dx: number, dy: number) {
    const s = scale(this.view.z);
    this.set({ ...this.view, x: this.view.x - dx / s, y: this.view.y - dy / s });
  }
  private set(v: View) {
    this.touched = true;
    this.view = { z: v.z, x: Math.max(mx(86), Math.min(mx(95), v.x)), y: Math.max(my(27.6), Math.min(my(19.4), v.y)) };
    this.paint();
  }

  private listen() {
    const { stage } = this, { signal } = this.off;
    const fingers = new Map<number, [number, number]>();
    let last: { d: number; x: number; y: number } | null = null;
    stage.addEventListener("pointerdown", (e) => {
      if ((e.target as Element).closest(".pop,.zoom") || e.button) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      this.moved = false;
      last = null;
      cancelAnimationFrame(this.flying);
    }, { signal });
    addEventListener("pointermove", (e) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      if (fingers.size === 1) {
        const dx = e.clientX - was[0], dy = e.clientY - was[1];
        if (!this.moved && Math.hypot(dx, dy) < 4) return;
        this.moved = true;
        stage.classList.add("drag");
        this.shift(dx, dy);
      }
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size !== 2) return;
      this.moved = true;
      const [a, b] = [...fingers.values()] as [[number, number], [number, number]], r = stage.getBoundingClientRect();
      const now = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2 - r.left, y: (a[1] + b[1]) / 2 - r.top };
      if (last) { this.shift(now.x - last.x, now.y - last.y); this.set(this.zoomAt(this.view.z + Math.log2(now.d / last.d), now.x, now.y)); }
      last = now;
    }, { signal });
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return;
      last = null;
      if (!fingers.size) { stage.classList.remove("drag"); setTimeout(() => { this.moved = false; }); }
    };
    addEventListener("pointerup", up, { signal });
    addEventListener("pointercancel", up, { signal });
    // The wheel scrolls the page. With Ctrl it zooms the map, and so does pinching on a trackpad.
    stage.addEventListener("wheel", (e) => {
      if ((e.target as Element).closest(".pop")) return;
      if (!e.ctrlKey && !e.metaKey) return this.onHint();
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      this.set(this.zoomAt(this.view.z - e.deltaY * (e.deltaMode ? 0.05 : 0.006), e.clientX - r.left, e.clientY - r.top));
    }, { signal, passive: false });
    stage.addEventListener("dblclick", (e) => {
      if ((e.target as Element).closest(".pop,.zoom,.pin")) return;
      const r = stage.getBoundingClientRect();
      this.fly(this.zoomAt(this.view.z + 1.2, e.clientX - r.left, e.clientY - r.top), 300);
    }, { signal });
    stage.addEventListener("keydown", (e) => {
      if (e.target !== stage) return;
      const way = ({ ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] } as Record<string, [number, number]>)[e.key];
      if (way) { e.preventDefault(); this.shift(...way); } else if (e.key === "+" || e.key === "=") this.zoom(1.2); else if (e.key === "-") this.zoom(-1.2);
    }, { signal });
  }
}
