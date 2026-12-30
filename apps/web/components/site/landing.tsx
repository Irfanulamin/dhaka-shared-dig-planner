"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { drawCity, drawPhone, loadAtlas, spotOf, type Atlas, type Spot } from "@/lib/atlas";
import { CITIES, CITY_KEYS, type City } from "@/lib/places";
import { isPublic, useStore } from "@/lib/store";
import { Days } from "./days";
import { Hero } from "./hero";
import { Uncover } from "./landing-motion";
import { Phones } from "./phones";
import { Street } from "./street";
import "./landing.css";

/** Draws again when the canvas changes its size. */
function useDrawing(draw: ((canvas: HTMLCanvasElement) => void) | null) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !draw) return;
    const watch = new ResizeObserver(() => draw(el));
    watch.observe(el);
    return () => watch.disconnect();
  }, [draw]);
  return canvas;
}

function CityCard({ city, atlas, spots, big, order }: { city: City; atlas: Atlas | null; spots: Spot[]; big: boolean; order: number }) {
  const canvas = useDrawing(useMemo(() => (atlas ? (el) => drawCity(el, atlas, city, spots, big) : null), [atlas, city, spots, big]));
  return <Link className="cy" href={`/map?city=${city}`}><Uncover canvas={canvas} ready={Boolean(atlas)} order={order} /><span className="cn">{CITIES[city].name}<span>{spots.length} {spots.length === 1 ? "dig" : "digs"}</span></span></Link>;
}

const Footer = () => (
  <footer><div className="wrap fo">
    <div><Link className="flex items-center gap-2.5 text-xl font-semibold" href="/"><Logo className="size-9" />Dig Planner</Link><p>One map of road digs across Bangladesh, so agencies can share a cut and everyone can see who digs a road and until when.</p></div>
    {[{ name: "Planner", links: [["/map", "Live map"], ["/ask", "Ask the AI"], ["/docs", "How it works"], ["/join", "Ask to join"]] }, { name: "Desks", links: [["/agency", "Agency"], ["/city", "City office"], ["/admin", "Super admin"]] }].map((g) => <div key={g.name}><h3>{g.name}</h3><ul>{g.links.map(([href, name]) => <li key={href}><Link href={href!}>{name}</Link></li>)}</ul></div>)}
    <div className="fb"><span>Every dig, date and note is invented. The agencies exist, but none of them supplied data or took part.</span><span>Roads © OpenStreetMap contributors. Boundaries © geoBoundaries.</span></div>
  </div></footer>
);

export function Landing() {
  const digs = useStore((s) => s.digs);
  /** Planned or open now. What is finished is on the live map. */
  const spots = useMemo(() => digs.filter(isPublic).map(spotOf).filter((s) => s.tone !== "finished"), [digs]);
  const byCity = useMemo(() => Object.fromEntries(CITY_KEYS.map((c) => [c, spots.filter((s) => s.dig.city === c)])) as Record<City, Spot[]>, [spots]);
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [problem, setProblem] = useState(false);
  useEffect(() => {
    let here = true;
    loadAtlas().then((a) => here && setAtlas(a), () => here && setProblem(true));
    return () => { here = false; };
  }, []);
  const phone = useDrawing(useMemo(() => (atlas ? (el) => drawPhone(el, atlas, byCity.dhaka) : null), [atlas, byCity]));

  return (
    <div className="lp">
      <main>
        <Hero atlas={atlas} problem={problem} spots={spots} />
        <Street />
        <Days />
        <section className="wrap next" aria-labelledby="h-next">
          <h2 id="h-next">Is your road next?</h2>
          <p className="lead">{spots.length} digs by {new Set(spots.map((s) => s.dig.org_id)).size} agencies are planned or open in {CITY_KEYS.length} cities. Pick yours.</p>
          <div className="cities">{CITY_KEYS.map((c, i) => <CityCard key={c} city={c} atlas={atlas} spots={byCity[c]} big={i === 0} order={i} />)}</div>
        </section>
        <Phones map={phone} />
      </main>
      <Footer />
    </div>
  );
}
