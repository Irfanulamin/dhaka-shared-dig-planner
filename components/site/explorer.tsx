"use client";
import { Buildings, MagnifyingGlass, MapPin, SquaresFour } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DigMap } from "@/components/map/dig-map";
import { PURPOSE_ICON, ToneMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { CITIES, CITY_KEYS, isCity, viewOf, type Place } from "@/lib/places";
import { PURPOSES } from "@/lib/core/types";
import { isPublic, toneOf, useStore, worksIn, type Tone } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { DigCard } from "./dig-card";
import { count, PURPOSE_LABEL } from "@/lib/labels";

const ORDER: Tone[] = ["late", "digging", "planned", "finished"];

export function Explorer() {
  const router = useRouter();
  const digs = useStore((s) => s.digs);
  const orgs = useStore((s) => s.orgs);
  const [url, setUrl] = useUrlState();
  const [active, setActive] = useState<string | null>(null);
  const [q, setQ] = useState(url.get("q") ?? "");
  const asked = url.get("city");
  const place: Place = isCity(asked) ? asked : "all";
  const agency = url.get("agency") ?? "all";
  const purpose = url.get("purpose") ?? "all";
  const hidden = url.get("hide") ?? "";

  const shown = useMemo(() => digs
    .filter((d) => isPublic(d) && (place === "all" || d.city === place) && `${d.road} ${CITIES[d.city].name}`.toLowerCase().includes(q.trim().toLowerCase()) && (agency === "all" || d.org_id === agency) && (purpose === "all" || d.purpose === purpose))
    .sort((a, b) => ORDER.indexOf(toneOf(a)) - ORDER.indexOf(toneOf(b)) || a.start_date.localeCompare(b.start_date)), [digs, q, agency, purpose, place]);
  const visible = useMemo(() => shown.filter((d) => !hidden.split(".").includes(toneOf(d))), [shown, hidden]);
  const mapDigs = useMemo(() => visible.map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [visible]);
  const fit = useMemo(() => ((q || agency !== "all" || purpose !== "all") && visible.length ? visible.map((d) => d.line) : [viewOf(place)]), [visible, q, agency, purpose, place]);
  const choosePlace = (next: string) => {
    const city = isCity(next) ? next : "all";
    setUrl({ city: city === "all" ? null : city, agency: agency !== "all" && worksIn(orgs, agency, city) ? agency : null });
  };
  const clear = () => { setQ(""); setUrl({ q: null, city: null, agency: null, purpose: null, hide: null }); };

  return (
    <main className="min-h-svh lg:grid lg:grid-cols-[27rem_minmax(0,1fr)]">
      <div className="px-4 pt-24 lg:order-1 lg:pb-10 lg:pl-6">
        <h1 className="text-[clamp(1.75rem,1.4rem+1.4vw,2.375rem)] leading-tight font-semibold tracking-tight">See who is digging your road, and until when</h1>
        <p className="mt-2 text-balance text-muted">Road digs in nine cities of Bangladesh, on one map.</p>
        <div className="mt-5 grid gap-2">
          <Select label="City" placeholder="All of Bangladesh" value={place} onChange={choosePlace}
            choices={[{ value: "all", label: "All of Bangladesh", icon: MapPin }, ...CITY_KEYS.map((c) => ({ value: c, label: CITIES[c].name, icon: MapPin }))]} />
          <label className="relative block">
            <span className="sr-only">Search by road or city</span>
            <MagnifyingGlass size={18} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input type="search" value={q} placeholder="For example: Mirpur Road" onChange={(e) => { setQ(e.target.value); setUrl({ q: e.target.value }); }}
              className="h-11 w-full rounded-md border border-line-strong bg-surface pr-3 pl-10 text-base placeholder:text-muted" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Select label="Agency" placeholder="All agencies" value={agency} onChange={(v) => setUrl({ agency: v === "all" ? null : v })}
              choices={[{ value: "all", label: "All agencies", icon: Buildings }, ...orgs.filter((o) => o.type === "agency" && worksIn(orgs, o.id, place)).map((o) => ({ value: o.id, label: o.name, icon: Buildings }))]} />
            <Select label="Purpose" placeholder="All purposes" value={purpose} onChange={(v) => setUrl({ purpose: v === "all" ? null : v })}
              choices={[{ value: "all", label: "All purposes", icon: SquaresFour }, ...PURPOSES.map((p) => ({ value: p, label: PURPOSE_LABEL[p], icon: PURPOSE_ICON[p] }))]} />
          </div>
        </div>
      </div>

      <div className="relative mt-4 h-[46svh] lg:sticky lg:top-0 lg:order-2 lg:row-span-2 lg:mt-0 lg:h-svh">
        <DigMap digs={mapDigs} active={active} onHover={setActive} onPick={(id) => router.push(`/road/${id}`)} fit={fit} onCity={choosePlace} className="h-full" />
        <div role="group" aria-label="Show on the map" className="absolute bottom-3 left-3 grid grid-cols-2 gap-x-1 rounded-lg border bg-surface p-1 shadow-float sm:grid-cols-4">
          {ORDER.map((tone) => {
            const off = hidden.split(".").includes(tone);
            return (
              <button key={tone} type="button" aria-pressed={!off} onClick={() => {
                const now = new Set(hidden.split(".").filter(Boolean));
                if (off) now.delete(tone); else now.add(tone);
                setUrl({ hide: [...now].join(".") });
              }} className={cn("flex h-8 items-center rounded-sm px-2 transition-[background-color,opacity] hover:bg-soft pointer-coarse:h-10", off && "line-through opacity-50")}><ToneMark tone={tone} /></button>
            );
          })}
        </div>
        <p className="absolute top-3 right-3 rounded-md bg-highlight px-2 py-1 text-xs font-medium lg:top-24">Simulated data</p>
      </div>

      <section className="min-h-[60svh] px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:order-3 lg:-mt-4 lg:pl-6">
        <p aria-live="polite" className="pb-2 text-sm font-medium tabular-nums">{count(visible.length, "dig")}</p>
        {visible.length ? (
          <div className="overflow-hidden rounded-lg border bg-surface">{visible.map((d) => <DigCard key={d.id} dig={d} active={active === d.id} onHover={setActive} />)}</div>
        ) : (
          <div className="grid justify-items-start gap-3 rounded-lg border bg-surface p-5">
            <p>{q ? `No dig matches “${q}”.` : "No dig matches these filters."}</p>
            <Button onClick={clear}>Show every dig</Button>
          </div>
        )}
      </section>
    </main>
  );
}
