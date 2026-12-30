"use client";
import { Buildings, MapPin, RoadHorizon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TONE_ICON, TONE_TEXT } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { around, drawBase, drawDigs, drawNames, fitBox, scale, surface, toneInk, type Atlas, type Spot } from "@/lib/atlas";
import { count, TONE_LABEL } from "@/lib/labels";
import { CITIES, CITY_KEYS, isCity, type City } from "@/lib/places";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { orgName, useStore } from "@/lib/store";
import { cn, showDay } from "@/lib/utils";
import { RisingTitle } from "./landing-motion";

const ROWS = 3;
const day = (iso: string) => Date.parse(iso) / 864e5;
const TODAY = day(SAMPLE_TODAY);
const byRoad = (spots: Spot[]) => {
  const roads = new Map<string, Spot[]>();
  for (const s of spots) roads.set(s.dig.road, [...(roads.get(s.dig.road) ?? []), s]);
  return [...roads].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
};
const when = ({ tone, dig }: Spot) => (tone === "planned" ? `from ${showDay(dig.start_date)}` : tone === "late" ? `was due ${showDay(dig.end_date)}` : `until ${showDay(dig.end_date)}`);

/** The roads of one city, standing still. A press on a road name chooses that road, nothing drags or zooms. */
function CityMap({ atlas, spots, road, onRoad, foot }: { atlas: Atlas | null; spots: Spot[]; road: string; onRoad: (road: string) => void; foot: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: Math.round(e!.contentRect.width), h: Math.round(e!.contentRect.height) }));
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, []);
  const view = useMemo(() => fitBox(around(spots), size, { l: 90, r: 90, t: 64, b: foot + 40 }, 13), [spots, size, foot]);
  const names = useMemo(() => {
    const s = scale(view.z), put: { name: string; x: number; y: number; r: number }[] = [];
    for (const [name, list] of byRoad(spots).sort((a, b) => Number(b[0] === road) - Number(a[0] === road))) {
      const x = (list.reduce((n, d) => n + d.x, 0) / list.length - view.x) * s + size.w / 2, y = (list.reduce((n, d) => n + d.y, 0) / list.length - view.y) * s + size.h / 2;
      const r = name.length * 3.6 + 18;
      // Four names at most. The rest are in the list of roads.
      if (put.length > 3 || y < 44 || y > size.h - foot - 8) continue;
      const at = Math.max(r + 8, Math.min(size.w - r - 8, x));
      if (!put.some((p) => Math.abs(p.x - at) < p.r + r + 24 && Math.abs(p.y - y) < 76)) put.push({ name, x: at, y, r });
    }
    return put;
  }, [spots, road, view, size, foot]);

  useEffect(() => {
    const el = canvas.current!;
    if (!size.w) return;
    const ink = toneInk(), here = spots.filter((s) => s.dig.road === road), start = performance.now();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let next = 0;
    const draw = (now: number) => {
      const k = calm ? 1 : Math.min(1, Math.max(0, (now - start) / 600)), e = 1 - (1 - k) ** 3, S = surface(el);
      drawBase(S, view, atlas);
      drawDigs(S, view, spots, 7, "#fff");
      drawDigs(S, view, spots, 4, ink);
      drawDigs(S, view, here, 7 + 15 * e, "rgba(113,213,97,.6)");
      drawDigs(S, view, here, 4 + 3 * e, ink);
      drawNames(S, view, atlas, names.map((n) => ({ px: n.x, py: n.y - 26 })));
      if (k < 1) next = requestAnimationFrame(draw);
    };
    next = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(next);
  }, [atlas, spots, road, view, names, size]);

  return (
    <>
      <canvas ref={canvas} aria-hidden />
      {names.map((n) => <button key={n.name} type="button" aria-pressed={n.name === road} onClick={() => onRoad(n.name)} className="rd" style={{ left: n.x, top: n.y }}><span>{n.name}</span></button>)}
    </>
  );
}

/** Everybody who digs one road, on one line of time. */
function RoadCard({ city, road, spots, agency, onAgency }: { city: City; road: string; spots: Spot[]; agency: string; onAgency: (id: string) => void }) {
  const orgs = useStore((s) => s.orgs);
  const from = Math.min(TODAY, ...spots.map((s) => day(s.dig.start_date))) - 4, to = Math.max(TODAY, ...spots.map((s) => day(s.dig.end_date))) + 4;
  const at = (d: number) => `${((d - from) / (to - from)) * 100}%`;
  const more = spots.length - ROWS;
  return (
    <div className="rc">
      <div className="rh"><div><h2>{road}</h2><p>{CITIES[city].name}{more > 0 ? `, and ${more} more on the live map` : ""}</p></div><p className="n"><b>{spots.length}</b>{spots.length === 1 ? "dig" : "digs"}</p></div>
      <ul style={{ minHeight: `${ROWS * 3.75}rem` }}>
        {spots.slice(0, ROWS).map((s) => {
          const Icon = TONE_ICON[s.tone], end = s.tone === "late" ? TODAY : day(s.dig.end_date);
          return (
            <li key={s.dig.id}><button type="button" aria-pressed={s.dig.org_id === agency} onClick={() => onAgency(s.dig.org_id)}>
              <span className="who"><Icon size={18} weight="fill" className={TONE_TEXT[s.tone]} aria-label={TONE_LABEL[s.tone]} /><span className="truncate">{orgName(orgs, s.dig.org_id)}</span></span>
              <span className={cn("when", s.tone === "late" && "text-late")}>{when(s)}</span>
              <span className="tr" aria-hidden><i style={{ left: at(day(s.dig.start_date)), right: `calc(100% - ${at(end)})`, background: `var(--${s.tone})` }} /><em style={{ left: at(TODAY) }} /></span>
            </button></li>
          );
        })}
      </ul>
    </div>
  );
}

export function Hero({ atlas, problem, spots }: { atlas: Atlas | null; problem: boolean; spots: Spot[] }) {
  const orgs = useStore((s) => s.orgs);
  const [city, setCity] = useState<City>("dhaka");
  const [asked, setRoad] = useState("Mirpur Road");
  const [who, setWho] = useState("");
  const [foot, setFoot] = useState(290);
  const card = useRef<HTMLDivElement>(null);

  const inCity = useMemo(() => spots.filter((s) => s.dig.city === city), [spots, city]);
  const roads = useMemo(() => byRoad(inCity), [inCity]);
  const road = roads.some(([name]) => name === asked) ? asked : (roads[0]?.[0] ?? "");
  const here = useMemo(() => inCity.filter((s) => s.dig.road === road).sort((a, b) => a.dig.start_date.localeCompare(b.dig.start_date)), [inCity, road]);
  // An agency is always chosen, so every box says something true about this road.
  const agency = here.some((s) => s.dig.org_id === who) ? who : (here.find((s) => s.tone === "digging") ?? here[0])?.dig.org_id ?? "";

  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setFoot(el.offsetHeight + 24));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return (
    <section className="hero" aria-label="Find the digs on a road">
      <div className="wrap hg">
        <div className="intro">
          <RisingTitle lines={["Dig a road once,", "not once per agency"]} />
          <p className="lead">Water, gas, power and internet agencies put their plans on one map. When two want the same road, they share one cut.</p>
          <div className="pick">
            <div><span>City</span><Select label="City" placeholder="Choose a city" value={city} onChange={(c) => isCity(c) && setCity(c)} choices={CITY_KEYS.map((c) => ({ value: c, label: CITIES[c].name, icon: MapPin }))} className="h-12" /></div>
            <div><span>Road</span><Select label="Road" placeholder="Choose a road" value={road} onChange={setRoad} choices={roads.map(([name]) => ({ value: name, label: name, icon: RoadHorizon }))} className="h-12" /></div>
            <div><span>Agency</span><Select label="Agency" placeholder="Choose an agency" value={agency} onChange={setWho} choices={[...new Set(here.map((s) => s.dig.org_id))].map((id) => ({ value: id, label: orgName(orgs, id), icon: Buildings }))} className="h-12" /></div>
          </div>
          <div className="acts">
            <Button asChild kind="primary" size="lg"><Link href={`/map?city=${city}&q=${encodeURIComponent(road)}`}>Open it on the live map</Link></Button>
            <Button asChild size="lg"><Link href={`/ask?q=${encodeURIComponent(`Who digs on ${road} in ${CITIES[city].name}, and until when?`)}`}>Ask about this road</Link></Button>
          </div>
        </div>
        <div className="panel">
          <div key={city} className="city"><CityMap atlas={atlas} spots={inCity} road={road} onRoad={setRoad} foot={foot} /></div>
          {problem ? <p className="sorry">The map could not load. The digs are still listed below.</p> : null}
          {here.length ? <div ref={card} className="rcbox"><RoadCard city={city} road={road} spots={here} agency={agency} onAgency={setWho} /></div> : <div className="rcbox"><p className="rc none">{count(0, "dig")} in {CITIES[city].name} right now. Choose another city.</p></div>}
        </div>
      </div>
    </section>
  );
}
