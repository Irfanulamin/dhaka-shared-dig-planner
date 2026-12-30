"use client";
import { Buildings, MapPin, MapTrifold } from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import { DigMap } from "@/components/map/dig-map";
import { PlaceSearch } from "@/components/map/place-search";
import { TONE_ICON, TONE_TEXT } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import type { Point } from "@/lib/core/types";
import { count } from "@/lib/labels";
import { CITIES, CITY_KEYS, isCity, viewOf, type Place } from "@/lib/places";
import { isPublic, toneOf, useStore, worksIn, type Tone } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { DigCard } from "./dig-card";
import { DigPanel, DigTip } from "./dig-facts";

const ORDER: Tone[] = ["late", "digging", "planned", "finished"];
const SHORT: Partial<Record<Tone, string>> = { late: "Late", digging: "Digging", planned: "Planned", finished: "Finished" };

export function Explorer() {
  const digs = useStore((s) => s.digs);
  const orgs = useStore((s) => s.orgs);
  const placesOn = useStore((s) => s.features.places);
  const [url, setUrl] = useUrlState();
  const [active, setActive] = useState<string | null>(null);
  const [row, setRow] = useState<string | null>(null);
  const [here, setHere] = useState<string[]>([]);
  const [spot, setSpot] = useState<Point | null>(null);
  const [q, setQ] = useState(url.get("q") ?? "");
  const mapBox = useRef<HTMLDivElement>(null);
  const asked = url.get("city");
  const place: Place = isCity(asked) ? asked : "all";
  const agency = url.get("agency") ?? "all";
  const tab = ORDER.find((t) => t === url.get("show")) ?? "all";
  const chosen = digs.find((d) => d.id === url.get("dig") && isPublic(d));

  const choose = (id: string, all: string[] = []) => {
    setUrl({ dig: id }, true);
    setHere(all);
    setRow(null);
    // On a phone the map stands above the list, so the page goes up to it.
    if (matchMedia("(width < 64rem)").matches) mapBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const text = spot ? "" : q.trim().toLowerCase();
  const found = useMemo(() => digs
    .filter((d) => isPublic(d) && (place === "all" || d.city === place) && `${d.road} ${CITIES[d.city].name}`.toLowerCase().includes(text) && (agency === "all" || d.org_id === agency))
    .sort((a, b) => ORDER.indexOf(toneOf(a)) - ORDER.indexOf(toneOf(b)) || a.start_date.localeCompare(b.start_date)), [digs, text, agency, place]);
  const visible = useMemo(() => (tab === "all" ? found : found.filter((d) => toneOf(d) === tab)), [found, tab]);
  const mapDigs = useMemo(() => visible.map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [visible]);
  const fit = useMemo(() => ((text || agency !== "all") && found.length ? found.map((d) => d.line) : [viewOf(place)]), [found, text, agency, place]);
  const tabs = useMemo(() => [
    { value: "all", label: "All", icon: <MapTrifold size={17} />, count: found.length },
    ...ORDER.map((t) => { const Mark = TONE_ICON[t]; return { value: t as string, label: SHORT[t]!, icon: <Mark size={17} weight="fill" className={TONE_TEXT[t]} />, count: found.filter((d) => toneOf(d) === t).length }; }),
  ], [found]);
  const choosePlace = (next: string) => {
    const city = isCity(next) ? next : "all";
    setUrl({ dig: null, city: city === "all" ? null : city, agency: agency !== "all" && worksIn(orgs, agency, city) ? agency : null });
  };
  const clear = () => { setQ(""); setSpot(null); setUrl({ dig: null, q: null, city: null, agency: null, show: null }); };

  return (
    <main className="min-h-svh lg:grid lg:h-svh lg:grid-cols-[24rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
      <div className="px-4 pt-24 lg:order-1 lg:pl-6">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight">Who is digging your road?</h1>
        <div className="mt-4 grid gap-2">
          <PlaceSearch label={placesOn ? "Search a road, house or area" : "Search a road"} placeholder={placesOn ? "Road, house or area" : "For example: Mirpur Road"} city={place} value={q}
            onChange={(v) => { setQ(v); setSpot(null); setUrl({ q: v }); }} onSpot={(at) => { setSpot(at); if (at) setUrl({ dig: null, q: null }); }} />
          <div className="grid grid-cols-2 gap-2">
            <Select label="City" placeholder="All cities" value={place} onChange={choosePlace}
              choices={[{ value: "all", label: "All cities", icon: MapPin }, ...CITY_KEYS.map((c) => ({ value: c, label: CITIES[c].name, icon: MapPin }))]} />
            <Select label="Agency" placeholder="All agencies" value={agency} onChange={(v) => setUrl({ dig: null, agency: v === "all" ? null : v })}
              choices={[{ value: "all", label: "All agencies", icon: Buildings }, ...orgs.filter((o) => o.type === "agency" && worksIn(orgs, o.id, place)).map((o) => ({ value: o.id, label: o.name, icon: Buildings }))]} />
          </div>
        </div>
      </div>

      <div ref={mapBox} data-map-frame className="relative mt-4 h-[72svh] bg-background lg:order-2 lg:row-span-2 lg:mt-0 lg:h-svh">
        <DigMap full digs={mapDigs} active={active ?? row ?? chosen?.id} onHover={setActive} onPick={choose} tip={(ids) => <DigTip digs={ids.flatMap((id) => digs.find((d) => d.id === id) ?? [])} />} tipOn={row} focus={chosen?.line} spot={spot} fit={fit} onCity={choosePlace} className="h-full" />
        <Segmented label="Which digs to show" value={tab} onChange={(v) => setUrl({ dig: null, show: v === "all" ? null : v })} choices={tabs}
          className="absolute inset-x-3 top-3 z-10 mx-auto flex bg-surface shadow-float sm:right-auto sm:mx-0 lg:top-24 lg:left-5" />
        {chosen ? <DigPanel key={chosen.id} dig={chosen} here={here} onPick={(id) => choose(id, here)} onClose={() => setUrl({ dig: null })} className="absolute inset-x-3 bottom-3 z-20 max-h-[62%] animate-[fade-in_0.35s_var(--ease-out)] sm:right-auto sm:w-80 lg:top-40 lg:bottom-auto lg:left-5 lg:max-h-[calc(100%-12rem)]" /> : null}
        <p className="absolute bottom-2 left-3 z-10 rounded-sm bg-surface/90 px-1.5 py-0.5 text-xs text-muted">Simulated data</p>
      </div>

      {/* On a computer only this list scrolls. On a phone it is part of the page. */}
      <section className="min-h-[60svh] px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:order-3 lg:flex lg:min-h-0 lg:flex-col lg:pb-5 lg:pl-6">
        <p aria-live="polite" className="pb-2 text-sm text-muted tabular-nums">{count(visible.length, "dig")}</p>
        {visible.length ? (
          <div key={`${tab} ${place} ${agency} ${text}`} className="overflow-clip rounded-lg border bg-surface lg:scroll-thin lg:min-h-0 lg:overflow-y-auto">{visible.map((d) => <DigCard key={d.id} dig={d} active={active === d.id || chosen?.id === d.id} onHover={setRow} onPick={choose} />)}</div>
        ) : (
          <div className="grid justify-items-start gap-3 rounded-lg border bg-surface p-5">
            <p>{text ? `No dig matches “${q}”.` : "No dig matches your choice."}</p>
            <Button onClick={clear}>Show every dig</Button>
          </div>
        )}
      </section>
    </main>
  );
}
