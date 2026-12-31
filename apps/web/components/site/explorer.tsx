"use client";
import { Buildings, MagnifyingGlass, MapTrifold, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { RoadworkMap } from "@/components/map/roadwork-map";
import type { Pad } from "@/components/map/live-layers";
import { PlaceSearch } from "@/components/map/place-search";
import { TONE_ICON, TONE_TEXT } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { Point } from "@/lib/core/types";
import { count } from "@/lib/labels";
import type { Roadwork } from "@/lib/sample/data";
import { CITIES, covers, DIVISIONS, isPlace, viewOf, type Place } from "@/lib/places";
import { placeChoices } from "@/components/ui/place-choices";
import { isPublic, toneOf, useStore, worksIn, type Tone } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { RoadworkCard } from "./roadwork-card";
import { RoadworkPanel, sameCut } from "./roadwork-panel";

const ORDER: Tone[] = ["late", "working", "planned", "finished"];
const SHORT: Partial<Record<Tone, string>> = { late: "Late", working: "Working", planned: "Planned", finished: "Finished" };

/** What the bar and the list cover. The same sizes stand in the classes below. */
function pad(): Pad {
  const w = document.documentElement.clientWidth;
  if (w < 1024) return { top: 188, right: w < 640 ? 66 : 24, bottom: 40, left: 12 };
  return { top: 124, right: 88, bottom: 44, left: 24 + (w < 1280 ? 320 : 368) + 30 };
}
/** A field of the search: a small name above, the choice below it, and the whole field can be pressed. */
const FIELD = "h-[3.25rem] items-end rounded-none border-0 bg-transparent px-3 pb-1 font-medium [&>[data-front=icon]]:hidden [&>[data-front=image]]:size-5 [&>svg:last-child]:mb-[5px]";
const NAME = "pointer-events-none absolute top-1.5 left-3 z-1 text-[0.8125rem] leading-[1.125rem] text-muted";

/** On a phone the choices and the list come out below the search. */
const BELOW = "max-lg:bg-surface max-lg:shadow-float max-lg:transition-[opacity,translate,visibility] max-lg:ease-out";
const OPEN = "max-lg:duration-300", SHUT = "max-lg:invisible max-lg:-translate-y-2 max-lg:opacity-0 max-lg:duration-150";
const PLACES = placeChoices();

export function Explorer() {
  const roadworks = useStore((s) => s.roadworks);
  const orgs = useStore((s) => s.orgs);
  const rules = useStore((s) => s.rules);
  const placesOn = useStore((s) => s.features.places);
  const [url, setUrl] = useUrlState();
  const [active, setActive] = useState<string | null>(null);
  /** The roadwork under the mouse. It opens the same card as a press, only the map stays where it is. */
  const [peek, setPeek] = useState<string | null>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [row, setRow] = useState<string | null>(null);
  const [spot, setSpot] = useState<Point | null>(null);
  const [q, setQ] = useState(url.get("q") ?? "");
  const [sought, setSought] = useState(q);
  /** On a phone the list opens below the search and closes again. On a computer it always stands there. */
  const [listOn, setListOn] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const asked = url.get("city");
  const place: Place = isPlace(asked) ? asked : "all";
  const agency = url.get("agency") ?? "all";
  const tab = ORDER.find((t) => t === url.get("show")) ?? "all";
  const chosen = roadworks.find((d) => d.id === url.get("roadwork") && isPublic(d));

  // A short wait on both sides: passing over a pin opens nothing, and there is time to move from the pin into its card.
  const look = (id: string | null) => { clearTimeout(wait.current); wait.current = setTimeout(() => setPeek(id), id ? 90 : 260); };
  const unlook = () => { clearTimeout(wait.current); setPeek(null); };
  useEffect(() => () => clearTimeout(wait.current), []);
  const choose = (id: string) => {
    unlook();
    setUrl({ roadwork: id }, true);
    setRow(null);
    setListOn(false);
  };
  const text = spot ? "" : q.trim().toLowerCase();
  const found = useMemo(() => roadworks
    .filter((d) => isPublic(d) && covers(place, d.city) && `${d.road} ${CITIES[d.city].name} ${DIVISIONS[CITIES[d.city].division].name} division`.toLowerCase().includes(text) && (agency === "all" || d.org_id === agency))
    .sort((a, b) => ORDER.indexOf(toneOf(a)) - ORDER.indexOf(toneOf(b)) || a.start_date.localeCompare(b.start_date)), [roadworks, text, agency, place]);
  const visible = useMemo(() => (tab === "all" ? found : found.filter((d) => toneOf(d) === tab)), [found, tab]);
  const mapRoadworks = useMemo(() => visible.map((d) => ({ id: d.id, line: d.line, tone: toneOf(d), road: d.road, city: d.city, logo: orgs.find((o) => o.id === d.org_id)?.logo })), [visible, orgs]);
  const fit = useMemo(() => ((sought.trim() || agency !== "all") && found.length ? found.map((d) => d.line) : [viewOf(place)]), [sought, agency, place, roadworks]);
  const tabs = useMemo(() => [
    { value: "all", label: "All", icon: <MapTrifold size={17} />, count: found.length },
    ...ORDER.map((t) => { const Mark = TONE_ICON[t]; return { value: t as string, label: SHORT[t]!, icon: <Mark size={17} weight="fill" className={TONE_TEXT[t]} />, count: found.filter((d) => toneOf(d) === t).length }; }),
  ], [found]);
  const close = () => { unlook(); setUrl({ roadwork: null }); };
  const under = peek && peek !== chosen?.id ? roadworks.find((d) => d.id === peek && isPublic(d)) : undefined;
  const card = (d: Roadwork) => {
    const others = sameCut(d, roadworks, rules.clash_distance_m, rules.min_shared_length_m);
    return { id: d.id, line: d.line, place: [d, ...others].map((o) => o.id).sort()[0], onClose: close,
      details: <div onPointerEnter={() => clearTimeout(wait.current)} onPointerLeave={(e) => { if (e.pointerType === "mouse") look(null); }}><RoadworkPanel roadwork={d} others={others} onPick={choose} onClose={close} className="max-h-[min(27rem,calc(100svh-15rem))] max-lg:max-h-[min(20rem,50svh)]" /></div> };
  };
  const open = chosen ? card(chosen) : undefined, over = under ? card(under) : undefined;
  // The map waits until the typing stops. The list answers at once.
  useEffect(() => { const wait = setTimeout(() => setSought(spot ? "" : q), 400); return () => clearTimeout(wait); }, [q, spot]);
  // A roadwork that was picked on the map comes into view in the list. Only the list moves.
  useEffect(() => {
    const box = list.current, line = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !line || box.scrollHeight <= box.clientHeight) return;
    const [a, b] = [box.getBoundingClientRect(), line.getBoundingClientRect()];
    if (b.top < a.top || b.bottom > a.bottom) box.scrollTo({ top: box.scrollTop + b.top - a.top - 80, behavior: "smooth" });
  }, [chosen?.id]);
  useEffect(() => {
    if (!chosen && !under) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { clearTimeout(wait.current); setPeek(null); setUrl({ roadwork: null }); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [chosen, under, setUrl]);
  useEffect(() => {
    if (!listOn) return;
    // The choices of a dropdown lie outside the panel, but they belong to it.
    const away = (e: PointerEvent) => { const at = e.target as HTMLElement; if (!panel.current?.contains(at) && !at.closest("[role=listbox],[data-radix-popper-content-wrapper]")) { setListOn(false); (document.activeElement as HTMLElement | null)?.blur(); } };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [listOn]);
  const choosePlace = (next: string) => {
    const city: Place = isPlace(next) ? next : "all";
    setUrl({ roadwork: null, city: city === "all" ? null : city, agency: agency !== "all" && worksIn(orgs, agency, city) ? agency : null });
  };
  const clear = () => { setQ(""); setSpot(null); setUrl({ roadwork: null, q: null, city: null, agency: null, show: null }); };

  const filtered = Boolean(q || spot || place !== "all" || agency !== "all" || tab !== "all");
  const find = (e: FormEvent) => {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    if ((text || agency !== "all") && visible[0]) choose(visible[0].id);
    else setListOn(false);
  };

  return (
    <main className="map-in relative h-svh overflow-hidden [--working:var(--amber)] [--planned:var(--primary)] [--list:20rem] xl:[--list:23rem]">
      <div data-map-frame className="absolute inset-0">
        <RoadworkMap full live={pad} roadworks={mapRoadworks} active={active ?? row ?? under?.id ?? chosen?.id} onHover={(id) => { setActive(id); look(id); }} onPick={choose} chosen={open} peek={over} spot={spot} fit={fit}
          controls="right-3 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-14" className="h-full bg-[#f1f4f1] max-lg:[&_.maplibregl-ctrl-bottom-right]:bottom-[env(safe-area-inset-bottom)]" />
        {/* The bar stands on white, and the map comes out of it below. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-2 h-[calc(var(--bar)+3rem)] bg-linear-to-b from-white from-25% via-white/80 via-60% to-white/0" />
        <p className="absolute bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 z-1 rounded-sm bg-surface/90 px-1.5 py-0.5 text-xs text-muted lg:bottom-2 lg:left-[calc(var(--list)+2.75rem)]">Simulated data</p>
      </div>

      {/* On a computer one box with the list. On a phone the same parts lie on the map: the search, the filter bar below it, and the list only while somebody searches. */}
      <section ref={panel} aria-label="List of roadworks" className="absolute z-10 flex flex-col max-lg:pointer-events-none max-lg:inset-x-3 max-lg:top-[calc(5rem+env(safe-area-inset-top))] max-lg:*:pointer-events-auto lg:top-[calc(var(--bar)+0.25rem)] lg:bottom-6 lg:left-6 lg:w-(--list) lg:overflow-hidden lg:rounded-lg lg:border lg:bg-surface lg:shadow-float">
        <div className="max-lg:contents lg:border-b lg:px-5 lg:pt-5 lg:pb-4">
          <h1 className="text-2xl leading-[1.875rem] font-semibold tracking-[-0.015em] max-lg:sr-only">Who is working on your road?</h1>
          <form role="search" onSubmit={find} onFocus={(e) => { if (e.target.matches("input")) setListOn(true); }} className="max-lg:contents lg:mt-4 lg:grid lg:grid-cols-2 lg:rounded-md lg:border lg:border-line-strong">
            <div className="pointer-events-auto flex items-center pr-1.5 max-lg:order-1 max-lg:rounded-[1.75rem] max-lg:border max-lg:bg-surface max-lg:pl-2 max-lg:shadow-float max-lg:transition-colors max-lg:focus-within:border-primary-hover lg:col-span-2 lg:border-b">
              <div className="min-w-0 flex-1"><PlaceSearch pill slot={slot} label={placesOn ? "Road or place" : "Road"} placeholder={placesOn ? "Road, house or area" : "For example: Mirpur Road"} city={place} value={q}
                onChange={(v) => { setQ(v); setSpot(null); setUrl({ q: v }); }} onSpot={(at) => { setSpot(at); if (at) setListOn(false); if (at) setUrl({ roadwork: null, q: null }); }} /></div>
              <button type="button" aria-label="Clear the search and the filters" inert={!filtered} onClick={clear} className={cn("grid size-11 shrink-0 place-items-center rounded-full text-muted transition-[color,opacity] duration-150 hover:text-foreground", !filtered && "opacity-0")}><X size={18} weight="bold" /></button>
              <button aria-label="Find roadworks" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-on-brand transition-colors duration-150 hover:bg-brand-hover pointer-coarse:size-11"><MagnifyingGlass size={18} weight="bold" /></button>
            </div>
            <div className={cn("grid grid-cols-2 lg:contents", BELOW, listOn ? OPEN : SHUT, "max-lg:pointer-events-auto max-lg:order-3 max-lg:mt-2 max-lg:rounded-t-lg max-lg:border")}>
            <div className="relative border-r"><span aria-hidden className={NAME}>Area</span>
              <Select label="Division or district" placeholder="All of Bangladesh" value={place} onChange={choosePlace} className={cn(FIELD, "rounded-bl-[11px]")}
                choices={PLACES} /></div>
            <div className="relative"><span aria-hidden className={NAME}>Agency</span>
              <Select label="Agency" placeholder="All agencies" value={agency} onChange={(v) => setUrl({ roadwork: null, agency: v === "all" ? null : v })} className={cn(FIELD, "rounded-br-[11px]")}
                choices={[{ value: "all", label: "All agencies", icon: Buildings, image: null }, ...orgs.filter((o) => o.type === "agency" && worksIn(orgs, o.id, place)).map((o) => ({ value: o.id, label: o.name, icon: Buildings, image: o.logo ?? null }))]} /></div>
            </div>
          </form>
          <div role="group" aria-label="Which roadworks to show" className="flex gap-1.5 max-lg:pointer-events-auto max-lg:order-2 max-lg:-mx-3 max-lg:mt-2 max-lg:overflow-x-auto max-lg:overscroll-x-contain max-lg:px-3 max-lg:pb-1 max-lg:[scrollbar-width:none] lg:mt-3.5 lg:flex-wrap">{tabs.map((t) => (
            <button key={t.value} type="button" aria-pressed={t.value === tab} onClick={() => setUrl({ roadwork: null, show: t.value === "all" ? null : t.value })}
              className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-150 max-lg:shadow-xs pointer-coarse:h-10 lg:pointer-coarse:h-11", t.value === tab ? "border-primary bg-primary text-on-primary [&_span]:text-sage [&_svg]:text-sage" : "bg-surface hover:border-line-strong [&_span]:text-muted")}>
              {t.icon}{t.label}<span className="font-normal tabular-nums max-lg:hidden">{t.count}</span>
            </button>
          ))}</div>
        </div>
        <p aria-live="polite" className="sr-only">{count(visible.length, "roadwork")}</p>
        <div ref={setSlot} className={cn("lg:hidden max-lg:order-3 max-lg:border-x", BELOW, listOn ? OPEN : SHUT)} />
        {visible.length ? (
          <div ref={list} key={`${tab} ${place} ${agency} ${text}`} className={cn("scroll-thin overflow-y-auto overscroll-y-contain px-2 pb-2 max-lg:order-4 max-lg:max-h-[42svh] max-lg:rounded-b-lg max-lg:border max-lg:border-t-0 pt-1 lg:min-h-0 lg:flex-1", BELOW, listOn ? OPEN : SHUT)}>{visible.map((d) => <RoadworkCard key={d.id} roadwork={d} active={active === d.id} chosen={chosen?.id === d.id} onHover={setRow} onPick={choose} />)}</div>
        ) : (
          <div className={cn("grid justify-items-center gap-4 px-5 py-7 text-center text-muted max-lg:order-4 max-lg:rounded-b-lg max-lg:border max-lg:border-t-0", BELOW, listOn ? OPEN : SHUT)}>
            <p className="text-balance">{text ? `No roadwork matches “${q}”.` : "No roadwork matches your choice."}</p>
            <Button onClick={clear}>Show every roadwork</Button>
          </div>
        )}
      </section>
    </main>
  );
}
