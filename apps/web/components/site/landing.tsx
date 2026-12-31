"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/logo";
import { loadAtlas, spotOf, type Atlas, type Spot } from "@/lib/atlas";
import { card, landOf, pictureOf } from "@/lib/division-map";
import { SHAPES } from "@/lib/division-shapes";
import { CITIES, DIVISION_KEYS, DIVISIONS, wholeOf, type Division } from "@/lib/places";
import { isPublic, useStore } from "@/lib/store";
import { Days } from "./days";
import { Hero } from "./hero";
import { Phone } from "./phone";
import { Street } from "./street";
import "./landing.css";

/** How the growth moves: a soft start, a long run, a calm end. */
const run = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

/** The roads of a division grow out of its main town when the card comes into view. Pointing at the card sends a light through them. */
function DivisionCard({ division, atlas, spots, big, order }: { division: Division; atlas: Atlas | null; spots: Spot[]; big: boolean; order: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pulse = useRef<() => void>(undefined);
  const started = useRef(false);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !atlas) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let one: ReturnType<typeof card> | null = null, frame = 0, wide = 0;
    const play = (ms: number, wait: number, draw: (k: number) => void) => {
      const from = performance.now() + wait;
      const step = (now: number) => { const k = Math.max(0, Math.min(1, (now - from) / ms)); draw(run(k)); if (k < 1) frame = requestAnimationFrame(step); else { frame = 0; one?.whole(); } };
      frame = requestAnimationFrame(step);
    };
    const view = new IntersectionObserver((seen) => {
      // A busy browser hands over several answers at once. Only the last one says where the card is now.
      if (!seen.at(-1)?.isIntersecting) return;
      view.disconnect();
      one = card(el, pictureOf(atlas, division, spots), big);
      wide = el.clientWidth;
      el.dataset.on = "true";
      // New data from the server redraws the card, it does not grow again.
      if (calm || started.current) one.whole(); else play(big ? 3150 : 2700, (order % 4) * 160, one.grow());
      started.current = true;
    }, { threshold: 0.3 });
    view.observe(el);
    const size = new ResizeObserver(() => { if (!one || wide === el.clientWidth) return; wide = el.clientWidth; cancelAnimationFrame(frame); frame = 0; one.whole(); });
    size.observe(el);
    pulse.current = () => { if (!calm && one && !frame) play(1500, 0, one.light()); };
    return () => { cancelAnimationFrame(frame); view.disconnect(); size.disconnect(); pulse.current = undefined; };
  }, [atlas, division, spots, big, order]);
  return <Link className="cy" href={`/map?city=${wholeOf(division)}`} onPointerEnter={(e) => { if (e.pointerType === "mouse") pulse.current?.(); }} onFocus={() => pulse.current?.()}><span className="map"><svg viewBox={SHAPES[division].box} aria-hidden style={{ padding: big ? 34 : 16 }}><path d={SHAPES[division].d} /></svg><canvas ref={canvas} aria-hidden /></span><span className="cn">{DIVISIONS[division].name}<span>{spots.length} {spots.length === 1 ? "roadwork" : "roadworks"}</span></span></Link>;
}

const still = () => () => {};
/** The year of today, also when the page was built last year. */
const Year = () => useSyncExternalStore(still, () => new Date().getFullYear(), () => 2026);

const Footer = () => (
  <footer><div className="wrap fo">
    <div><Link className="flex items-center gap-2.5 text-xl font-semibold" href="/"><Logo className="h-11" /></Link><p>One map of roadworks across Bangladesh, so agencies can share a cut and everyone can see who is working on a road and until when.</p></div>
    {[{ name: "Planner", links: [["/map", "Live map"], ["/ask", "Ask OG"], ["/docs", "How it works"], ["/join", "Ask to join"]] }, { name: "Desks", links: [["/agency", "Agency"], ["/city", "City office"], ["/admin", "Super admin"]] }].map((g) => <div key={g.name}><h3>{g.name}</h3><ul>{g.links.map(([href, name]) => <li key={href}><Link href={href!}>{name}</Link></li>)}</ul></div>)}
    <div className="fb"><span>Every roadwork, date and note is invented. The agencies exist, but none of them supplied data or took part.</span><span>© <Year /> Oligoli. All rights reserved. <Link href="/docs#credits" className="relative pointer-coarse:after:absolute pointer-coarse:after:-inset-3">Map credits</Link></span></div>
  </div></footer>
);

export function Landing() {
  const roadworks = useStore((s) => s.roadworks);
  /** Planned or open now. What is finished is on the live map. */
  const spots = useMemo(() => roadworks.filter(isPublic).map(spotOf).filter((s) => s.tone !== "finished"), [roadworks]);
  const byDivision = useMemo(() => Object.fromEntries(DIVISION_KEYS.map((d) => [d, spots.filter((s) => CITIES[s.roadwork.city].division === d)])) as Record<Division, Spot[]>, [spots]);
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  useEffect(() => {
    let here = true, tries = 0, wait: ReturnType<typeof setTimeout> | undefined;
    // After the first screen has played, the roads of the divisions are worked out one by one, each in a free moment.
    const free = (run: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 60));
    const prepare = (a: Atlas, i = 0) => { const d = DIVISION_KEYS[i]; if (here && d) free(() => { landOf(a, d); prepare(a, i + 1); }); };
    // A bad connection gets more chances, each after a longer pause, and one more when the internet is back.
    const load = () => loadAtlas().then((a) => { if (!here) return; removeEventListener("online", load); setAtlas(a); wait = setTimeout(() => prepare(a), 2800); }, () => { if (here && tries++ < 5) wait = setTimeout(load, 1500 * tries); });
    void load();
    addEventListener("online", load);
    return () => { here = false; clearTimeout(wait); removeEventListener("online", load); };
  }, []);

  return (
    <div className="lp">
      <main>
        <Hero atlas={atlas} spots={spots} />
        <Street />
        <Days />
        <section className="wrap next" aria-labelledby="h-next">
          <h2 id="h-next">Is your road next?</h2>
          <p className="lead">{spots.length} roadworks by {new Set(spots.map((s) => s.roadwork.org_id)).size} agencies are planned or open across Bangladesh. Pick your division.</p>
          <div className="cities">{DIVISION_KEYS.map((d, i) => <DivisionCard key={d} division={d} atlas={atlas} spots={byDivision[d]} big={i === 0} order={i} />)}</div>
        </section>
        <Phone />
      </main>
      <Footer />
    </div>
  );
}
