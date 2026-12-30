"use client";
import { Buildings, CalendarBlank, CaretDown, ChatCircleText, CheckCircle, CornersOut, Drop, Flame, GitMerge, MagnifyingGlass, MapPin, MapTrifold, Minus, Plus, WifiHigh, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Logo } from "@/components/logo";
import { TONE_ICON, TONE_TEXT } from "@/components/marks";
import { drawCity, drawPhone, drawRoad, loadAtlas, spotOf, type Atlas, type Spot } from "@/lib/atlas";
import { count, TONE_LABEL } from "@/lib/labels";
import { CITIES, CITY_KEYS, isCity, type City } from "@/lib/places";
import { isPublic, orgName, useStore, type Tone } from "@/lib/store";
import { cn, showDay } from "@/lib/utils";
import { HeroEngine, type Group } from "./hero-engine";
import { InstallButton } from "./install";
import { APART, CREWS, TOGETHER, FROM, HANDOVER, MONTHS, SPAN } from "./shared-cut";
import "./landing.css";

const TONES: Tone[] = ["late", "digging", "planned", "finished"];
const SHORT: Record<string, string> = { late: "Late", digging: "Digging", planned: "Planned", finished: "Finished" };
const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const when = ({ tone, dig }: Spot) => (tone === "planned" ? `from ${showDay(dig.start_date)}` : `${tone === "finished" ? "done" : "until"} ${showDay(dig.end_date)}`);
const isLive = (s: Spot) => s.tone !== "finished";
const Mark = ({ tone, size = 20 }: { tone: Tone; size?: number }) => { const Icon = TONE_ICON[tone]; return <Icon size={size} weight="fill" aria-hidden className={cn("shrink-0", TONE_TEXT[tone])} />; };

const EMPTY = { q: "", city: "" as City | "", agency: "", tone: "" as Tone | "" };
type Filter = typeof EMPTY;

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

function Picture({ atlas, spot, spots }: { atlas: Atlas | null; spot: Spot; spots: Spot[] }) {
  const canvas = useDrawing(useMemo(() => (atlas ? (el) => drawRoad(el, atlas, spot, spots.filter((s) => s.dig.road === spot.dig.road && s.dig.city === spot.dig.city)) : null), [atlas, spot, spots]));
  return <canvas ref={canvas} aria-hidden />;
}

function CityCard({ city, atlas, spots, big, onPick }: { city: City; atlas: Atlas | null; spots: Spot[]; big: boolean; onPick: () => void }) {
  const canvas = useDrawing(useMemo(() => (atlas ? (el) => drawCity(el, atlas, city, spots, big) : null), [atlas, city, spots, big]));
  return <button type="button" className="cy" onClick={onPick}><canvas ref={canvas} aria-hidden /><div>{CITIES[city].name}<span className="tabular-nums">{spots.length}<b style={{ fontWeight: 400 }}> planned or open</b></span></div></button>;
}

function Days() {
  const [shared, setShared] = useState(false);
  const days = shared ? TOGETHER : APART;
  const [shown, setShown] = useState(days);
  useEffect(() => {
    if (shown === days) return;
    const id = requestAnimationFrame(() => setShown((n) => { const way = days - n; return n + Math.sign(way) * Math.max(1, Math.round(Math.abs(way) * 0.12)); }));
    return () => cancelAnimationFrame(id);
  }, [shown, days]);
  const strip = (start: number, length: number) => ({ "--l": `${(start / SPAN) * 100}%`, "--w": `${(length / SPAN) * 100}%` }) as CSSProperties;
  const start = (i: number) => (shared ? FROM + i * HANDOVER : CREWS[i]!.start);
  return (
    <section className="wrap days" aria-labelledby="h-days">
      <h2 id="h-days" style={{ maxWidth: "17em" }}>Three crews on one road close it for {APART} days. Sharing one cut takes {TOGETHER}.</h2>
      <div className="dg">
        <div className="big">
          <div><strong aria-hidden>{shown}</strong><p aria-hidden>days closed, with {shared ? "one shared cut" : "three separate cuts"}</p><p role="status" className="sr-only">{days} days closed</p></div>
          <div className="seg" role="group" aria-label="How the agencies plan">{[false, true].map((m) => <button key={String(m)} type="button" aria-pressed={shared === m} onClick={() => setShared(m)}>{m ? "Together" : "Each alone"}</button>)}</div>
        </div>
        <div className="tl">
          {CREWS.map((c, i) => { const Icon = [Drop, Flame, WifiHigh][i]!; return [<span key={c.name} className="n"><Icon size={20} aria-hidden />{c.name}</span>, <div key={`${c.name} days`} className="lane"><i style={strip(start(i), c.days)} /></div>]; })}
          <span className="n">The road</span><div className="road">{CREWS.map((c) => <i key={c.name} style={shared ? strip(FROM, TOGETHER) : strip(c.start, c.days)} />)}</div>
          <div className="mo" aria-hidden>{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
          <p className="ft">An invented example on one road, with {HANDOVER} days between crews.</p>
        </div>
      </div>
    </section>
  );
}

const Tag = ({ children, style, className }: { children: React.ReactNode; style?: CSSProperties; className?: string }) => <span className={cn("tag", className)} style={style}>{children}</span>;

/** Who does what, with a small drawing of the thing itself. */
const Sides = () => (
  <section className="wrap sides" aria-labelledby="h-sides">
    <div className="sh"><h2 id="h-sides">Agencies and the city work on the same dig</h2><p className="lead end">An agency plans it. The city office adds what people near the road need, then decides. After the repair the city checks the road before it closes the dig.</p><Link className="btn lg" href="/docs">See how it works</Link></div>
    <div className="bento">
      <article className="card">
        <div className="art" aria-hidden>
          <svg viewBox="0 0 340 196" preserveAspectRatio="xMidYMid slice" fill="none"><g stroke="#DDE2DD" strokeWidth="10"><path d="M-10 30H350M-10 160H350M60-10V206M270-10V206" /></g><g stroke="#fff" strokeWidth="7"><path d="M-10 30H350M-10 160H350M60-10V206M270-10V206" /></g><path d="M-10 66H70c60 0 50 32 110 32M-10 130H70c60 0 50-32 110-32" stroke="#101814" strokeWidth="7" strokeLinecap="round" /><path d="M178 98H350" stroke="#71D561" strokeWidth="12" /><circle cx="180" cy="98" r="10" fill="#fff" stroke="#101814" strokeWidth="5" /></svg>
          <Tag style={{ left: 20, top: 18 }}><Drop size={18} />Water</Tag><Tag style={{ left: 20, bottom: 18 }}><Flame size={18} />Gas</Tag><Tag style={{ right: 16, bottom: 44 }}><CheckCircle size={18} weight="fill" className="text-finished" />One shared plan</Tag>
        </div>
        <div className="tx"><h3>An agency plans a dig</h3><p>It draws the line on the map. If another agency wants the same road, both get one shared plan.</p><Link className="link" href="/agency">Open the agency desk</Link></div>
      </article>
      <article className="card">
        <div className="art" aria-hidden><p className="say" style={{ left: 20, top: 24, margin: 0, color: "inherit" }}>Keep the clinic gate open in the morning.</p><p className="say b" style={{ right: 20, bottom: 18, margin: 0, color: "inherit" }}>School exams end on 12 January. Start after that.</p></div>
        <div className="tx"><h3>The city says what the road needs</h3><p>An officer adds schools, clinics and markets near the dig, and a shared plan keeps clear of them.</p><Link className="link" href="/city">Open the city desk</Link></div>
      </article>
      <article className="card wide">
        <div className="tx"><h3>The city decides</h3><p>Each city or municipality decides about its own roads. It sees the clash, the shared plan and the notes together.</p><Link className="link" href="/join">Bring your organisation</Link></div>
        <div className="art" aria-hidden><div className="plan"><h4>Mirpur Road</h4><span className="badge stamp">Approved</span><ul><li><GitMerge size={20} />Two plans meet in January</li><li><CalendarBlank size={20} />One shared dig, {TOGETHER} days</li><li><ChatCircleText size={20} />Clinic gate stays open</li><li><Buildings size={20} />Decided by a city officer</li></ul></div></div>
      </article>
    </div>
  </section>
);

const Footer = () => (
  <footer><div className="wrap fo">
    <div><Link className="flex items-center gap-2.5 text-xl font-semibold" href="/"><Logo className="size-9" />Dig Planner</Link><p>One map of road digs across Bangladesh, so agencies can share a cut and everyone can see who digs a road and until when.</p></div>
    {[{ name: "Planner", links: [["/map", "Live map"], ["/ask", "Ask the AI"], ["/docs", "How it works"], ["/join", "Ask to join"]] }, { name: "Desks", links: [["/agency", "Agency"], ["/city", "City office"], ["/admin", "Super admin"]] }].map((g) => <div key={g.name}><h3>{g.name}</h3><ul>{g.links.map(([href, name]) => <li key={href}><Link href={href!}>{name}</Link></li>)}</ul></div>)}
    <div className="fb"><span>Every dig, date and note is invented. The agencies exist, but none of them supplied data or took part.</span><span>Roads © OpenStreetMap contributors. Boundaries © geoBoundaries.</span></div>
  </div></footer>
);

export function Landing() {
  const digs = useStore((s) => s.digs);
  const orgs = useStore((s) => s.orgs);
  const spots = useMemo(() => digs.filter(isPublic).map(spotOf).sort((a, b) => TONES.indexOf(a.tone) - TONES.indexOf(b.tone) || a.dig.end_date.localeCompare(b.dig.end_date)), [digs]);
  const agencies = useMemo(() => orgs.filter((o) => o.type === "agency").sort((a, b) => a.name.localeCompare(b.name)), [orgs]);
  const roads = useMemo(() => [...new Set(spots.map((s) => s.dig.road))].sort(), [spots]);
  const liveIn = useMemo(() => Object.fromEntries(CITY_KEYS.map((c) => [c, spots.filter((s) => s.dig.city === c && isLive(s))])) as Record<City, Spot[]>, [spots]);

  const [filter, setFilter] = useState<Filter>(EMPTY);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [mapProblem, setMapProblem] = useState(false);
  const [hint, setHint] = useState(false);
  const [road, setRoad] = useState("");
  const [miss, setMiss] = useState("");
  const engine = useRef<HeroEngine>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** What the map should do when the next list arrives. */
  const move = useRef<"all" | "found" | false>(false);

  const fits = useCallback((s: Spot, f: Filter, tone = f.tone) => (!f.city || s.dig.city === f.city) && (!f.agency || s.dig.org_id === f.agency) && (!tone || s.tone === tone)
    && (!f.q || plain(`${s.dig.road} ${CITIES[s.dig.city].name} ${orgName(orgs, s.dig.org_id)}`).includes(plain(f.q))), [orgs]);
  const shown = useMemo(() => spots.filter((s) => fits(s, filter)), [spots, filter, fits]);
  const chosen = shown.find((s) => s.dig.id === chosenId) ?? null;
  const filtered = Boolean(filter.q || filter.city || filter.agency || filter.tone);

  useEffect(() => {
    let hints = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const e = (engine.current = new HeroEngine(stage.current!, canvas.current!, pins.current!, setGroups, () => {
      if (timer || hints++ > 1) return;
      setHint(true);
      timer = setTimeout(() => { setHint(false); timer = undefined; }, 1800);
    }));
    let here = true;
    loadAtlas().then((a) => { if (!here) return; setAtlas(a); e.setAtlas(a);
      // On a wide screen one open dig shows at once what the map tells.
      if (innerWidth > 1240) setChosenId((id) => id ?? useStore.getState().digs.find((d) => d.city === "dhaka" && d.status === "digging" && d.end_date > d.start_date)?.id ?? null); }, () => here && setMapProblem(true));
    return () => { here = false; clearTimeout(timer); e.destroy(); };
  }, []);
  useEffect(() => { engine.current?.show(shown, move.current); move.current = false; }, [shown]);
  useLayoutEffect(() => engine.current?.place(), [groups, chosen]);
  // The window of an open dig follows the list: when a filter hides the dig, it closes.
  const moveTo = useRef(false);
  useEffect(() => { engine.current?.choose(chosen, moveTo.current); moveTo.current = false; }, [chosen]);

  const toMap = () => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: innerWidth > 1040 ? 0 : stage.current!.getBoundingClientRect().top + scrollY - 64, behavior: calm ? "auto" : "smooth" });
  };
  const change = (next: Partial<Filter>, fly = true) => {
    const all = { ...filter, ...next };
    move.current = fly && (all.q || all.city || all.agency ? "found" : "all");
    if (fly) setChosenId(null);
    setFilter(all);
  };
  const open = (s: Spot) => {
    moveTo.current = true;
    setChosenId(s.dig.id);
    if (innerWidth <= 1040) toMap();
  };
  const find = (e: FormEvent) => {
    e.preventDefault();
    if (shown.length === 1) open(shown[0]!); else engine.current?.show(shown, filtered ? "found" : "all");
    if (innerWidth <= 1040) toMap();
  };
  const findRoad = (e: FormEvent) => {
    e.preventDefault();
    const q = road.trim();
    if (!q) return;
    if (!spots.some((s) => fits(s, { ...EMPTY, q }))) return setMiss(`No dig on “${q}”. Check the spelling, or pick a city below.`);
    setMiss("");
    change({ ...EMPTY, q });
    toMap();
  };
  const phone = useDrawing(useMemo(() => (atlas ? (el) => drawPhone(el, atlas, liveIn.dhaka) : null), [atlas, liveIn]));

  return (
    <div className="lp">
      <main>
        <section className="hero" aria-label="Live map of road digs">
          <div ref={stage} className="stage" tabIndex={0} role="application" aria-label="Map of Bangladesh with road digs. Arrow keys move the map, plus and minus zoom." onKeyDown={(e) => { if (e.key === "Escape") setChosenId(null); }}>
            <canvas ref={canvas} /><div className="fade" />
            <div ref={pins}>{groups.map((g) => {
              const first = g.spots[0]!, on = chosen && g.spots.includes(chosen) ? " on" : "", cities = [...new Set(g.spots.map((s) => CITIES[s.dig.city].name))];
              return g.spots.length === 1
                ? <button key={first.dig.id} type="button" className={`pin d${on}`} aria-label={`${first.dig.road}, ${cities[0]}, ${TONE_LABEL[first.tone]}`} onClick={() => { if (!engine.current?.moved) open(first); }}><span><Mark tone={first.tone} /></span></button>
                : <button key={g.spots.map((s) => s.dig.id).join()} type="button" className={`pin c${on}`} aria-label={`${g.spots.length} digs in ${cities.join(", ")}. Zoom in`} onClick={() => { if (engine.current?.moved) return; setChosenId(null); engine.current?.open(g); }}><span className="tabular-nums">{g.spots.length}</span>{cities.length === 1 && (engine.current?.view.z ?? 0) < 10 ? <em>{cities[0]}</em> : null}</button>;
            })}</div>
            {chosen ? (
              <div className="pop" role="dialog" aria-label={`Dig on ${chosen.dig.road}`}>
                <div className="shot"><Picture atlas={atlas} spot={chosen} spots={spots} /><span className="badge"><Mark tone={chosen.tone} size={16} />{TONE_LABEL[chosen.tone]}</span></div>
                <button type="button" className="x" aria-label="Close" onClick={() => { setChosenId(null); stage.current?.focus({ preventScroll: true }); }}><span><X size={16} /></span></button>
                <div className="pb"><h3>{chosen.dig.road}</h3><ul className="meta"><li><MapPin size={16} />{CITIES[chosen.dig.city].name}</li><li><Buildings size={16} />{orgName(orgs, chosen.dig.org_id)}</li></ul>
                  <div className="pf"><b className="tabular-nums first-letter:uppercase">{when(chosen)}</b><Link className="btn sec" href={`/ask?q=${encodeURIComponent(`Who digs on ${chosen.dig.road} in ${CITIES[chosen.dig.city].name}, and until when?`)}`}>Ask about it</Link></div></div>
              </div>
            ) : null}
            <div className="zoom" role="group" aria-label="Zoom"><button type="button" aria-label="Zoom in" onClick={() => engine.current?.zoom(1.2)}><Plus size={20} /></button><button type="button" aria-label="Zoom out" onClick={() => engine.current?.zoom(-1.2)}><Minus size={20} /></button><button type="button" aria-label="Show all of Bangladesh" onClick={() => { setChosenId(null); engine.current?.everything(); }}><CornersOut size={20} /></button></div>
            <p className="note">{mapProblem ? "The map could not load. The list still shows every dig." : "Simulated data. Map data © OpenStreetMap"}</p>
            <p className={cn("hint", hint && "on")} aria-hidden>Hold Ctrl and scroll to zoom the map</p>
          </div>
          <div className="intro">
            <h1>Dig a road once,<br />not once per agency</h1>
            <p className="lead">Water, gas, power and internet agencies across Bangladesh put their plans on one map. When two want the same road, they share one cut.</p>
            <form className="find" role="search" onSubmit={find}>
              <label>Road<input type="search" placeholder="Mirpur Road" autoComplete="off" list="roads" value={filter.q} onChange={(e) => change({ q: e.target.value }, false)} /></label>
              <label>City<select value={filter.city} onChange={(e) => change({ city: isCity(e.target.value) ? e.target.value : "" })}><option value="">All cities</option>{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].name}</option>)}</select><CaretDown size={16} aria-hidden /></label>
              <label>Agency<select value={filter.agency} onChange={(e) => change({ agency: e.target.value })}><option value="">All agencies</option>{agencies.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select><CaretDown size={16} aria-hidden /></label>
              <button className="go" aria-label="Find digs"><MagnifyingGlass size={22} /><span>Find digs</span></button>
              <datalist id="roads">{roads.map((r) => <option key={r} value={r} />)}</datalist>
            </form>
          </div>
          <aside className="panel" aria-label="List of digs">
            <div className="ph"><h2>Who is digging your road?</h2><div className="chips" role="group" aria-label="Which digs to show">{(["", ...TONES] as const).map((t) => <button key={t} type="button" className="chip" aria-pressed={filter.tone === t} onClick={() => change({ tone: t }, false)}>{t ? <Mark tone={t} size={16} /> : <MapTrifold size={16} aria-hidden />}{t ? SHORT[t] : "All"}<span>{spots.filter((s) => fits(s, filter, t)).length}</span></button>)}</div></div>
            <div className="pc"><span role="status" className="tabular-nums">{count(shown.length, "dig")}</span>{filtered ? <button type="button" onClick={() => change(EMPTY)}>Clear filters</button> : null}</div>
            <div ref={list} className="list scroll-thin">
              {shown.length ? shown.map((s) => <button key={s.dig.id} type="button" className="row" aria-current={s === chosen} onClick={() => open(s)}><Mark tone={s.tone} /><span><b>{s.dig.road}</b><small>{CITIES[s.dig.city].name}, {orgName(orgs, s.dig.org_id)}</small></span><time className="tabular-nums">{when(s)}</time></button>)
                : <div className="none">No dig matches your choice.<br /><button type="button" className="btn sec" onClick={() => change(EMPTY)}>Show every dig</button></div>}
            </div>
          </aside>
        </section>

        <div className="wrap"><ul className="stats" aria-label="On the map now">{[[spots.length, "digs on the map"], [spots.filter(isLive).length, "planned or open now"], [CITY_KEYS.length, "cities covered"], [new Set(spots.map((s) => s.dig.org_id)).size, "agencies with a dig here"]].map(([n, name]) => <li key={name}><b>{n}</b><span>{name}</span></li>)}</ul></div>

        <Sides />
        <Days />

        <section className="wrap next" aria-labelledby="h-next">
          <div className="nh">
            <div><h2 id="h-next">Is your road next?</h2><p className="lead">{count(spots.filter(isLive).length, "dig")} planned or open in {CITY_KEYS.length} cities. Pick a city to see it on the map.</p></div>
            <form className="ask" onSubmit={findRoad}><label><span className="sr-only">Road</span><MagnifyingGlass size={20} aria-hidden /><input type="search" placeholder="Mirpur Road" autoComplete="off" list="roads" value={road} onChange={(e) => { setRoad(e.target.value); setMiss(""); }} aria-invalid={Boolean(miss)} aria-describedby="miss" /></label><button className="btn lg">Find it</button></form>
            <p id="miss" role="alert" className="miss min-h-5">{miss}</p>
          </div>
          <div className="cities">{CITY_KEYS.map((c, i) => <CityCard key={c} city={c} atlas={atlas} spots={liveIn[c]} big={i === 0} onPick={() => { change({ ...EMPTY, city: c }); toMap(); }} />)}</div>
        </section>

        <section className="wrap phone" aria-labelledby="h-phone"><div className="pp">
          <div className="t"><h2 id="h-phone">Keep the map on your phone</h2><p className="lead">Open it once with internet, and the digs are there without internet too.</p><InstallButton className="btn lg" /></div>
          <div className="dev" aria-hidden><div className="scr"><canvas ref={phone} /><Tag><MagnifyingGlass size={18} />Mirpur Road</Tag><Tag className="off"><CheckCircle size={18} weight="fill" className="text-finished" />Saved for offline</Tag></div></div>
        </div></section>
      </main>
      <Footer />
    </div>
  );
}
