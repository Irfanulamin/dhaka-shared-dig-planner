"use client";
import { ArrowRight, Barricade, CalendarBlank, RoadHorizon, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { placeChoices } from "@/components/ui/place-choices";
import { Select } from "@/components/ui/select";
import type { Atlas, Spot } from "@/lib/atlas";
import { heroMap, loadStreets, placeOn, WEST, type RoadList, type Streets } from "@/lib/hero-map";
import { count } from "@/lib/labels";
import { CITIES, CITY_KEYS, covers, DIVISION_KEYS, DIVISIONS, isCity, isPlace, placeName, wholeOf, type Place } from "@/lib/places";
import { orgName, useStore } from "@/lib/store";
import { showDay } from "@/lib/utils";

/** What the front page says about a roadwork that is open, late or planned. */
const SAYS = {
  working: { icon: Barricade, head: "Working now", day: "Last day of work", word: "until" },
  late: { icon: WarningCircle, head: "Late", day: "Was due to end", word: "was due" },
  planned: { icon: CalendarBlank, head: "Planned", day: "First day of work", word: "from" },
};
type Kind = keyof typeof SAYS;
const ALL = "all";
const ORDER: Kind[] = ["working", "late", "planned"];
const kindOf = (s: Spot) => s.tone as Kind;
const dayOf = (s: Spot) => showDay(s.tone === "planned" ? s.roadwork.start_date : s.roadwork.end_date);
/** "Public Health Engineering (DPHE)" is DPHE on the small card. */
const short = (name: string) => /\(([^)]+)\)/.exec(name)?.[1] ?? name.replace(/ (Division|Communications|Authority|Department)$/, "");

export function Hero({ atlas, spots: all }: { atlas: Atlas | null; spots: Spot[] }) {
  const orgs = useStore((s) => s.orgs);
  /** It starts with the whole country. Then a division, a district with all its roadworks, and one road. */
  const [city, setCity] = useState<Place>(ALL);
  const [road, setRoad] = useState(ALL);
  const [picked, setPicked] = useState("");
  const [streets, setStreets] = useState<Streets | null>(null);
  const [problem, setProblem] = useState(false);
  const [away, setAway] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const map = useRef<ReturnType<typeof heroMap>>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);

  const every = useMemo(() => {
    const roads = new Map<string, RoadList>();
    for (const s of all) if (s.tone in SAYS) { const key = `${s.roadwork.city}|${s.roadwork.road}`; if (!roads.has(key)) roads.set(key, { city: s.roadwork.city, road: s.roadwork.road, spots: [] }); roads.get(key)!.spots.push(s); }
    for (const { spots } of roads.values()) spots.sort((a, b) => ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)) || a.roadwork.start_date.localeCompare(b.roadwork.start_date));
    return [...roads.values()].sort((a, b) => CITY_KEYS.indexOf(a.city) - CITY_KEYS.indexOf(b.city) || b.spots.length - a.spots.length || a.road.localeCompare(b.road));
  }, [all]);
  const roads = useMemo(() => every.filter((r) => covers(city, r.city)), [every, city]);
  const one = !isCity(city) ? undefined : roads.find((r) => r.road === road);
  /** What stands on the map: the roadworks of one road, or of one district. The country shows its divisions, a division its districts. */
  const on = useMemo(() => (one ? [one] : isCity(city) ? roads : []), [one, city, roads]);
  const here = useMemo(() => on.flatMap((r) => r.spots), [on]);
  const now = one ? Math.max(0, here.findIndex((s) => s.roadwork.id === picked)) : -1;
  const planned = here.findIndex((s, i) => i !== now && s.tone === "planned");
  const next = !one ? -1 : planned >= 0 ? planned : here.findIndex((_, i) => i !== now);
  const roadwork = here[now], then = here[next] ?? roadwork;
  const name = one?.road ?? "";
  const place = city === ALL ? "Bangladesh" : placeName(city);
  /** Open and planned roadworks of every district and division. */
  const sums = useMemo(() => { const n = new Map<string, number>(); for (const r of every) for (const k of [ALL, r.city, wholeOf(CITIES[r.city].division)]) n.set(k, (n.get(k) ?? 0) + r.spots.length); return n; }, [every]);
  const places = useMemo(() => placeChoices({ all: "Bangladesh", sum: (p) => sums.get(p) ?? 0, only: (c) => sums.has(c) }), [sums]);
  const roadworks = roads.reduce((n, r) => n + r.spots.length, 0), late = roads.reduce((n, r) => n + r.spots.filter((s) => s.tone === "late").length, 0);
  const who = (s: Spot) => short(orgName(orgs, s.roadwork.org_id));

  useEffect(() => {
    let alive = true;
    loadStreets().then((s) => alive && setStreets(s), () => alive && setProblem(true));
    return () => { alive = false; clearTimeout(wait.current); };
  }, []);
  useLayoutEffect(() => {
    if (!streets) return;
    map.current = heroMap(hero.current!, streets);
    return () => { map.current?.stop(); map.current = null; };
  }, [streets]);
  // The pins are on the page now, so the map can place them before anything is painted.
  useLayoutEffect(() => {
    if (streets) map.current?.show({ place: city, city: isCity(city) ? city : null, road: name, now, next, ...placeOn(streets, on) }, `${city}|${name}|${roadwork?.roadwork.id ?? ""}`);
  }, [streets, city, name, on, now, next, roadwork]);
  // After the scene and still before anything is painted, so no name flashes up before the roads have grown.
  useLayoutEffect(() => { if (atlas) map.current?.country(atlas); }, [atlas, streets]);

  const open = (to: Place, on = ALL) => { setCity(to); setRoad(on); setPicked(""); };
  const visit = (to: Place) => {
    if (to === city) return map.current?.back();
    clearTimeout(wait.current);
    if (!isCity(to) || !map.current || map.current.flies()) return open(to);
    setAway(true);
    wait.current = setTimeout(() => { map.current?.forget(); open(to); setAway(false); }, 280);
  };
  const press = (s: Spot) => { if (s === roadwork) return map.current?.back(); setRoad(s.roadwork.road); setPicked(s.roadwork.id); };
  const say = roadwork && SAYS[kindOf(roadwork)];

  return (
    <section ref={hero} className="hero" aria-label="Find the roadworks on a road">
      <div className="map" data-away={away || !streets || (city === ALL && !atlas) || undefined}>
        <canvas aria-hidden />
        <canvas className="net" aria-hidden />
        <div className="fade" />
        <div className="towns">{streets ? <>
          {DIVISION_KEYS.map((d) => <button key={wholeOf(d)} type="button" className="town whole" data-hide="" data-roadworks={sums.get(wholeOf(d)) ?? 0} data-left={WEST.has(d) || undefined} aria-label={`Show ${placeName(wholeOf(d))}`} onClick={() => visit(wholeOf(d))}><i /><span>{DIVISIONS[d].name}</span></button>)}
          {CITY_KEYS.map((c) => <button key={c} type="button" className="town" data-hide="" data-roadworks={sums.get(c) ?? 0} data-none={!sums.has(c) || undefined} data-me={(c === city && Boolean(one)) || undefined} aria-label={`Show ${CITIES[c].name}`} onClick={() => visit(c)}><i /><span>{CITIES[c].name}</span></button>)}
        </> : null}</div>
        <div className="pins">{streets ? here.map((s, i) => { const Mark = SAYS[kindOf(s)].icon; return <button key={s.roadwork.id} type="button" className="pin" data-kind={s.tone} aria-pressed={i === now} aria-label={`${who(s)}, ${SAYS[kindOf(s)].word} ${dayOf(s)}`} onClick={() => press(s)}><span><Mark weight="fill" className="i" aria-hidden /></span></button>; }) : null}</div>
        <span className="near">{then ? `${who(then)}, ${SAYS[kindOf(then)].word} ${dayOf(then)}` : ""}</span>
      </div>
      <div className="say">
        <h1><span>Close a road once,</span> <span>not once per agency</span></h1>
        <p className="lead">Water, gas, power and internet agencies put their plans on one map. When two want the same road, they share one cut.</p>
        <div className="pick">
          <div><Select label="Division or district" placeholder="Choose a place" value={city} onChange={(c) => visit(isPlace(c) ? c : ALL)} choices={places} /></div>
          <div><Select label="Road" placeholder="Choose a road" value={one ? `${one.city}|${one.road}` : ALL} onChange={(v) => { const to = roads.find((r) => `${r.city}|${r.road}` === v); open(to?.city ?? city, to?.road); }}
            choices={[{ value: ALL, label: "All roads", icon: RoadHorizon }, ...roads.map((r) => ({ value: `${r.city}|${r.road}`, label: r.road, icon: RoadHorizon, note: !isCity(city) ? CITIES[r.city].name : count(r.spots.length, "roadwork") }))]} /></div>
          <Link className="go" href={city === ALL ? "/map" : `/map?city=${city}${one ? `&q=${encodeURIComponent(one.road)}` : ""}`} aria-label={`Open ${name || place} on the live map`} title="Open on the live map"><ArrowRight className="i" aria-hidden /></Link>
        </div>
      </div>
      <div className="win" />
      <div className="card" data-kind={roadwork?.tone} aria-live="polite">
        <dl>
          <div><dt>{say ? say.head : count(roadworks, "roadwork")}</dt><dd>{roadwork ? who(roadwork) : `On ${count(roads.length, "road")}`}</dd></div>
          <div><dt>{roadwork ? dayOf(roadwork) : `${late} late`}</dt><dd>{say ? say.day : "Past the date"}</dd></div>
        </dl>
        <Link className="ask" href={`/ask?q=${encodeURIComponent(one ? `Who is working on ${one.road} in ${place}, and until when?` : `Which roads have roadworks in ${place} right now?`)}`}>Ask OG</Link>
      </div>
      {problem ? <p className="src">The map could not load. The roadworks are still listed here.</p> : null}
    </section>
  );
}
