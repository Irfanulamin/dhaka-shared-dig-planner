"use client";
import { ArrowLeft, CaretRight } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { RoadworkMap } from "@/components/map/roadwork-map";
import { TONE_ICON, TONE_TEXT, ToneMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { RangeField } from "@/components/ui/date-field";
import { Segmented } from "@/components/ui/segmented";
import { Tip } from "@/components/ui/tooltip";
import { addDays, daysBetween } from "@/lib/core/dates";
import { count, TONE_LABEL } from "@/lib/labels";
import { CITIES, divisionIn, isCity, placeName, viewOf, wholeOf, type Place } from "@/lib/places";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { isPublic, orgName, toneOf, usePlaceRoadworks, useStore, type Tone } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { cn, showDay } from "@/lib/utils";
import { RoadworkSheet } from "./roadwork-sheet";
import { PageTitle, Section } from "./parts";

const TONES: Tone[] = ["late", "working", "planned", "finished", "waiting"];
const DAY = /^\d{4}-\d{2}-\d{2}$/, STEP = 30;
const PERIODS = [{ value: "0", label: "Today" }, { value: "6", label: "7 days" }, { value: "29", label: "30 days" }, { value: "89", label: "3 months" }];

/** Which roads are closed on the days somebody chooses: the list and the map always show the same roadworks. */
export function PlanMap({ role }: { role: "city" | "admin" }) {
  const roadworks = usePlaceRoadworks();
  const { place, setPlace, orgs } = useStore();
  const fit = useMemo(() => [viewOf(place)], [place]);
  const [url, setUrl] = useUrlState();
  const [hidden, setHidden] = useState<Tone[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [side, setSide] = useState("map");
  const [limit, setLimit] = useState(STEP);
  const [draft, setDraft] = useState<{ from: string; to: string } | null>(null);
  const [a, b] = [url.get("from") ?? "", url.get("to") ?? ""], given = DAY.test(a) && DAY.test(b) && a <= b;
  const from = given ? a : SAMPLE_TODAY, to = given ? b : SAMPLE_TODAY;
  const show = (f: string, t: string) => { setLimit(STEP); setUrl({ from: f === SAMPLE_TODAY && t === SAMPLE_TODAY ? null : f, to: f === SAMPLE_TODAY && t === SAMPLE_TODAY ? null : t }); };
  const period = from === SAMPLE_TODAY ? PERIODS.find((p) => addDays(SAMPLE_TODAY, Number(p.value)) === to)?.value ?? "" : "";

  const found = useMemo(() => roadworks.filter((d) => isPublic(d) || d.status === "in_review").map((d) => ({ d, tone: toneOf(d) }))
    .filter(({ d, tone }) => d.start_date <= to && (d.end_date >= from || (tone === "late" && from <= SAMPLE_TODAY)))
    .sort((x, y) => TONES.indexOf(x.tone) - TONES.indexOf(y.tone) || x.d.end_date.localeCompare(y.d.end_date)), [roadworks, from, to]);
  const seen = useMemo(() => found.filter((f) => !hidden.includes(f.tone)), [found, hidden]);
  const lines = useMemo(() => seen.map(({ d, tone }) => ({ id: d.id, line: d.line, city: d.city, tone })), [seen]);

  /** The country lists its divisions and a division its districts, each with its number. A district goes straight to its roads. */
  const division = divisionIn(place);
  const groups = useMemo(() => {
    if (isCity(place)) return [];
    const sums = new Map<Place, { n: number; late: number }>();
    for (const { d, tone } of seen) { const key: Place = place === "all" ? wholeOf(CITIES[d.city].division) : d.city, o = sums.get(key) ?? { n: 0, late: 0 }; sums.set(key, { n: o.n + 1, late: o.late + Number(tone === "late") }); }
    return [...sums].sort((x, y) => y[1].n - x[1].n);
  }, [seen, place]);
  const top = Math.max(1, ...groups.map(([, g]) => g.n));
  const up: Place | null = isCity(place) ? wholeOf(CITIES[place].division) : division ? "all" : null;
  const go = (p: Place) => { setLimit(STEP); setPlace(p); };
  const says = (tone: Tone, start: string, end: string) => (tone === "late" ? `${count(daysBetween(end, SAMPLE_TODAY), "day")} late` : start > SAMPLE_TODAY ? `From ${showDay(start)}` : `Until ${showDay(end)}`);
  const high = "h-[clamp(26rem,68svh,50rem)]";

  return (
    <>
      <PageTitle title="Planning map" line="Choose the days and see which roads are closed then." />
      <Section className="p-2! md:p-2!">
        <div className="flex flex-wrap items-center gap-2 p-1 pb-3 md:p-2 md:pb-3.5">
          <Segmented label="Which days" value={period} onChange={(v) => show(SAMPLE_TODAY, addDays(SAMPLE_TODAY, Number(v)))} choices={PERIODS} className="max-sm:flex max-sm:w-full max-sm:[&>button]:flex-1" />
          <div className="w-full sm:w-60 [&>button]:h-11 [&>button]:rounded-full [&>button]:text-sm"><RangeField bare label="Other days" placeholder="Choose the days" from={draft?.from ?? from} to={draft?.to ?? (draft ? "" : to)} onChange={(f, t) => setDraft({ from: f, to: t })} onClose={() => { if (draft?.from && draft.to) show(draft.from, draft.to); setDraft(null); }} /></div>
          <div role="group" aria-label="Which roadworks to show" className="flex w-full gap-1 max-sm:scroll-thin max-sm:-mx-1 max-sm:w-[calc(100%+0.5rem)] max-sm:overflow-x-auto max-sm:px-1 max-sm:[overscroll-behavior-x:contain] max-sm:[&>button]:shrink-0 sm:flex-wrap">{TONES.map((tone) => {
            const on = !hidden.includes(tone);
            return <Tip key={tone} text={on ? "Hide these" : "Show these again"}><button type="button" aria-pressed={on} onClick={() => setHidden((h) => (on ? [...h, tone] : h.filter((t) => t !== tone)))} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm transition-[background-color,opacity] duration-150 pointer-coarse:h-11", on ? "bg-soft hover:bg-tint" : "opacity-55 hover:bg-soft")}><ToneMark tone={tone} className={cn(!on && "line-through")} /><span className="min-w-5 text-right text-muted tabular-nums">{found.filter((f) => f.tone === tone).length}</span></button></Tip>;
          })}</div>
          <Segmented label="Map or list" value={side} onChange={setSide} choices={[{ value: "map", label: "Map" }, { value: "list", label: "List" }]} className="flex w-full lg:hidden [&>button]:flex-1" />
        </div>
        <div className="grid gap-2 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)]">
          <div className={cn("scroll-thin min-w-0 overflow-y-auto rounded-[1.125rem] border", high, side === "map" && "max-lg:hidden")}>
            <header className="sticky top-0 z-10 flex min-h-16 items-center gap-2 border-b bg-surface px-4 py-2.5">
              {up ? <Tip text={`Back to ${placeName(up)}`}><Button kind="ghost" size="icon" aria-label={`Back to ${placeName(up)}`} onClick={() => go(up)} className="-ml-2"><ArrowLeft size={18} /></Button></Tip> : null}
              <div className="min-w-0"><h2 className="truncate font-semibold">{placeName(place)}</h2><p className="text-sm text-muted tabular-nums">{count(seen.length, "roadwork")}, {from === to ? (from === SAMPLE_TODAY ? "today" : showDay(from)) : `${showDay(from)} to ${showDay(to)}`}</p></div>
            </header>
            {groups.length ? <ul className="border-b p-2">{groups.map(([key, g]) => (
              <li key={key}><button type="button" onClick={() => go(key)} className="group grid h-11 w-full grid-cols-[7rem_minmax(0,1fr)_2rem_1rem] items-center gap-3 rounded-lg px-2 text-left text-sm transition-colors duration-150 hover:bg-soft">
                <span className="truncate font-medium">{placeName(key).replace(/ Division$/, "")}</span>
                <span className="flex h-2 gap-px overflow-hidden rounded-full bg-page" title={g.late ? `${g.late} late` : undefined}><span className="h-full bg-late transition-[width] duration-500 ease-out" style={{ width: `${(g.late / top) * 100}%` }} /><span className="h-full rounded-r-full bg-brand transition-[width] duration-500 ease-out" style={{ width: `${((g.n - g.late) / top) * 100}%` }} /></span>
                <span className="text-right font-semibold tabular-nums">{g.n}</span><CaretRight size={14} aria-hidden className="text-muted" />
              </button></li>
            ))}</ul> : null}
            {seen.length ? <ul className="p-2">{seen.slice(0, limit).map(({ d, tone }) => {
              const Mark = TONE_ICON[tone];
              return <li key={d.id}><button type="button" onClick={() => setUrl({ roadwork: d.id }, true)} onPointerEnter={() => setActive(d.id)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(d.id)} onBlur={() => setActive(null)} className={cn("grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-soft", active === d.id && "bg-soft")}>
                <Mark size={20} weight="fill" aria-label={TONE_LABEL[tone]} className={TONE_TEXT[tone]} />
                <span className="min-w-0"><span className="block truncate text-[0.9375rem] font-medium">{d.road}</span><span className="block truncate text-sm text-muted">{d.title}, {orgName(orgs, d.org_id)}</span></span>
                <span className={cn("text-right text-sm whitespace-nowrap tabular-nums", tone === "late" ? "font-medium text-late" : "text-muted")}>{says(tone, d.start_date, d.end_date)}</span>
              </button></li>;
            })}</ul> : <p className="px-6 py-16 text-center text-balance text-muted">No roadworks on these days. Choose other days or show a hidden kind again.</p>}
            {seen.length > limit ? <div className="p-3 pt-0"><Button className="w-full" onClick={() => setLimit((l) => l + STEP)}>Show {Math.min(STEP, seen.length - limit)} more</Button></div> : null}
          </div>
          <RoadworkMap bubbles roadworks={lines} active={active} fit={fit} onCity={go} onHover={setActive} onPick={(id) => setUrl({ roadwork: id }, true)} className={cn("rounded-[1.125rem]", high, side === "list" && "max-lg:hidden")} />
        </div>
      </Section>
      <RoadworkSheet id={url.get("roadwork")} role={role} onClose={() => setUrl({ roadwork: null })} />
    </>
  );
}
