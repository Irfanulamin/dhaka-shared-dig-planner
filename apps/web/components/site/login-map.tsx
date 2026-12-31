"use client";
import { useEffect, useRef } from "react";
import { FRAME, ink, loadAtlas, mx, my, surface, trace, type Atlas, type View } from "@/lib/atlas";
import { CITIES, DIVISION_KEYS } from "@/lib/places";

type Mood = "idle" | "wrong" | "done";
const DHAKA = { x: mx(CITIES.dhaka.center[0]), y: my(CITIES.dhaka.center[1]) };
const WATER = "#16402c";
/** In the order of the divisions: Dhaka, Chattogram, Sylhet, Rajshahi, Khulna, Barishal, Rangpur, Mymensingh. */
const SHADE = [0.15, 0.03, 0.09, 0.08, 0.02, 0.08, 0.02, 0.02];
const LAND: Record<Mood, string> = { idle: "#1f5239", wrong: "#6b3a36", done: "#3f8a4d" };

/** On a computer the whole country. In the low strip of a phone the middle of it, as wide as the screen. */
const viewIn = (w: number, h: number): View => {
  const wide = FRAME[2] - FRAME[0], tall = FRAME[3] - FRAME[1];
  return w > h * 1.3 ? { ...DHAKA, z: Math.log2((w * 0.95) / wide / 256) } : { x: (FRAME[0] + FRAME[2]) / 2, y: (FRAME[1] + FRAME[3]) / 2, z: Math.log2(Math.min((w * 0.88) / wide, (h * 0.86) / tall) / 256) };
};

/** Bangladesh with its divisions, rivers and roads. It stands still. A second sheet holds the same map in the color of the answer: red after a mistake, bright green after a sign-in. */
export function LoginMap({ mood }: { mood: Mood }) {
  const box = useRef<HTMLDivElement>(null);
  const paint = useRef<(m: Mood) => void>(null);
  const now = useRef(mood);
  useEffect(() => { now.current = mood; paint.current?.(mood); }, [mood]);

  useEffect(() => {
    const [ground, top] = [...box.current!.children] as [HTMLCanvasElement, HTMLCanvasElement];
    let gone = false, atlas: Atlas | null = null;
    const land = (el: HTMLCanvasElement, m: Mood) => {
      const width = box.current?.clientWidth ?? 0, height = box.current?.clientHeight ?? 0;
      if (!atlas || !width) return;
      const S = surface(el, { width, height }), { c } = S, v = viewIn(width, height), { bd, dist, shape, river, road } = atlas;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, width, height);
      trace(S, v, bd, true); c.fillStyle = LAND[m]; c.fill();
      // From here on only what lies on the land is drawn, so nothing sticks out over the border.
      c.globalCompositeOperation = "source-atop";
      // Every division has its own shade, so all eight can be told apart.
      DIVISION_KEYS.forEach((d, i) => { trace(S, v, shape.filter((o) => o.n === d), true); c.fillStyle = `rgb(167 228 158 / ${SHADE[i]})`; c.fill(); });
      trace(S, v, dist); ink(c, "rgb(167 228 158 / .1)", 0.8);
      for (const w of new Set(river.map((r) => r.w))) { trace(S, v, river.filter((r) => r.w === w)); ink(c, WATER, Math.max(0.8, (w ?? 1) * 0.36)); }
      trace(S, v, road.filter((r) => r.c)); ink(c, "rgb(167 228 158 / .2)", 0.7);
      trace(S, v, road.filter((r) => !r.c)); ink(c, "rgb(167 228 158 / .42)", 0.9);
      trace(S, v, shape, true); ink(c, "rgb(226 247 221 / .4)", 1.2);
    };
    // The color stays while it fades out, so it never jumps.
    paint.current = (m) => { if (m !== "idle") land(top, m); top.style.opacity = m === "idle" ? "0" : "1"; };
    const all = () => { land(ground, "idle"); paint.current?.(now.current); };
    loadAtlas().then((a) => { if (gone) return; atlas = a; all(); ground.dataset.on = "true"; }, () => {});
    const watch = new ResizeObserver(all);
    watch.observe(box.current!);
    return () => { gone = true; paint.current = null; watch.disconnect(); };
  }, []);
  return (
    <div ref={box} role="img" aria-label="Map of Bangladesh with its divisions, rivers and roads" className="absolute inset-0">
      <canvas className="absolute inset-0 size-full opacity-0 transition-opacity duration-700 ease-out data-on:opacity-100" />
      <canvas className="absolute inset-0 size-full opacity-0 transition-opacity duration-400 ease-out" />
    </div>
  );
}
