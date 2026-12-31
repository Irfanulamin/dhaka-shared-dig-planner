"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Composed, type Mark } from "@/components/charts/composed";
import { DayBars } from "@/components/charts/day-bars";
import { Donut } from "@/components/charts/donut";
import { Ranked, type RankedRow } from "@/components/charts/ranked";
import { ShareBars, type Cell, type Choice } from "@/components/charts/share-bars";
import { PURPOSE_ICON, STAT_LABEL, STATUS_ICON, StatusMark, TONE_ICON, type Stat } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { addDays, daysBetween } from "@/lib/core/dates";
import { isLate } from "@/lib/core/lifecycle";
import { PURPOSES, type Status } from "@/lib/core/types";
import { count, PURPOSE_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { CITIES, divisionIn, isCity, placeName, wholeOf, type Place } from "@/lib/places";
import { usePlaceDigs, useStore } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { showDate } from "@/lib/utils";
import { AdminDesk } from "./admin-desk";
import { Activity, LIST, SavingsCard, statOf, TurnCard, useTasks } from "./desk";
import { DigSheet } from "./dig-sheet";
import { GoLink, Grid, Kpis, PageTitle, Section } from "./parts";

const REACHED: Status[] = ["in_review", "approved", "digging", "restored", "closed"];
/** One year back and eight weeks ahead. The week of today is the last one that is not only planned. */
const BACK = 52, AHEAD = 8, NOW = BACK - 1;
const WEEKS = Array.from({ length: BACK + AHEAD }, (_, i) => addDays(SAMPLE_TODAY, (i - NOW) * 7 - 6));
const SPANS = [{ value: "13", label: "3 months" }, { value: "26", label: "6 months" }, { value: "52", label: "1 year" }];
/** Older entries still use the first name of this step. */
const isStart = (what: string) => what === "Work started" || what === "Digging started";
const weekOf = (day: string) => Math.floor(daysBetween(WEEKS[0]!, day) / 7);
const middle = (n: number[]) => (n.length ? [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)]! : null);
const SHOWN: Stat[] = ["in_review", "approved", "digging", "late", "restored", "closed"];
const TOPS = [{ value: "purpose", label: "Kind of work" }, { value: "status", label: "Status" }];
const byStat = (digs: Dig[]) => SHOWN.map((s): [Stat, number] => [s, digs.filter((d) => statOf(d) === s).length]);

export function Overview({ role }: { role: "city" | "admin" }) {
  const list = LIST[role];
  const router = useRouter();
  const { place, setPlace, requests } = useStore();
  const all = usePlaceDigs();
  const tasks = useTasks();
  const [url, setUrl] = useUrlState();
  const [across, setAcross] = useState("purpose");
  const division = divisionIn(place);
  const digs = useMemo(() => all.filter((d) => REACHED.includes(d.status)), [all]);
  const [span, setSpan] = useState("13");
  const from = NOW - Number(span) + 1;
  /** The weeks behind us come from the history of each roadwork, the weeks ahead from its planned dates. */
  const story = useMemo(() => {
    const none = () => WEEKS.map(() => 0);
    const [open, approved, started, restored] = [none(), none(), none(), none()], put = (list: number[], i: number) => { if (list[i] !== undefined) list[i]!++; };
    for (const d of digs) {
      const over = isLate(d, SAMPLE_TODAY), end = over ? SAMPLE_TODAY : d.end_date;
      if (d.status !== "in_review") WEEKS.forEach((_, i) => { const day = addDays(WEEKS[i]!, 6); if (d.start_date <= day && end >= day) open[i]!++; });
      for (const h of d.history ?? []) { const i = weekOf(h.at.slice(0, 10)); if (i <= NOW) put(h.what === "Approved" ? approved : isStart(h.what) ? started : h.what === "Road restored" ? restored : [], i); }
      if (d.status === "approved" && weekOf(d.start_date) > NOW) put(started, weekOf(d.start_date));
      if ((d.status === "approved" || d.status === "digging") && weekOf(d.end_date) > NOW) put(restored, weekOf(d.end_date));
    }
    return { open, approved, started, restored };
  }, [digs]);
  const sum = (list: number[], a: number, b = NOW) => list.slice(Math.max(0, a), b + 1).reduce((x, y) => x + y, 0);
  const marks: Mark[] = [
    { key: "open", name: "Open roads", kind: "area", color: "var(--brand)", values: story.open, total: story.open[NOW]! },
    { key: "approved", name: "Approved", kind: "bar", color: "var(--sage)", values: story.approved, total: sum(story.approved, from) },
    { key: "restored", name: "Road restored", kind: "bar", color: "var(--finished)", values: story.restored, total: sum(story.restored, from) },
    { key: "started", name: "Work started", kind: "line", color: "var(--primary)", values: story.started, total: sum(story.started, from) },
  ];
  const late = digs.filter((d) => isLate(d, SAMPLE_TODAY)).length;
  const facts = useMemo(() => {
    const stepOf = (d: Dig, what: string) => d.history?.find((h) => h.what === what || (what === "Work started" && isStart(h.what)))?.at.slice(0, 10);
    const done = digs.map((d) => ({ d, a: stepOf(d, "Work started"), b: stepOf(d, "Road restored") })).filter((o) => o.b && weekOf(o.b) >= from && weekOf(o.b) <= NOW);
    const onTime = done.filter((o) => o.b! <= o.d.end_date).length, peak = story.open.slice(from, NOW + 1).reduce((best, v, i) => (v > best.v ? { v, i: i + from } : best), { v: -1, i: from });
    const days = middle(done.filter((o) => o.a).map((o) => daysBetween(o.a!, o.b!)));
    return [
      { name: "Finished on time", value: done.length + late ? `${Math.round((onTime / (done.length + late)) * 100)}%` : "None yet", line: `${late} are late today` },
      { name: "From start to restored", value: days === null ? "None yet" : count(days, "day"), line: "Half of the roads were faster" },
      { name: "Most open at once", value: String(peak.v), line: `Week from ${showDate(WEEKS[peak.i]!)}` },
      { name: "Planned to start", value: String(sum(story.started, NOW + 1, NOW + AHEAD)), line: `In the next ${AHEAD} weeks` },
    ];
  }, [digs, story, from, late]);
  const toStatus = (s: Stat) => router.push(`${list}?roadworks.status=${s}`);

  const days = useMemo(() => Array.from({ length: 60 }, (_, i) => {
    const date = addDays(SAMPLE_TODAY, i - 29);
    const isLateOn = (d: Dig) => d.end_date < date && date <= SAMPLE_TODAY && isLate(d, SAMPLE_TODAY);
    const open = digs.filter((d) => d.status !== "in_review" && d.start_date <= date && (d.end_date >= date || isLateOn(d)));
    return { date, value: open.length, late: open.filter(isLateOn).length };
  }), [digs]);

  /** The country shows its divisions, a division its districts, and a district its roads. */
  const level = place === "all" ? "division" : division ? "city" : "road";
  const ranked: RankedRow[] = useMemo(() => {
    const groups = new Map<string, Dig[]>();
    for (const d of digs) { const key = level === "division" ? wholeOf(CITIES[d.city].division) : level === "city" ? d.city : d.road; groups.set(key, [...(groups.get(key) ?? []), d]); }
    return [...groups].sort((a, b) => b[1].length - a[1].length).slice(0, level === "road" ? 9 : 20).map(([key, own]) => ({ key, name: divisionIn(key) || isCity(key) ? placeName(key as Place) : key, parts: byStat(own) }));
  }, [level, digs]);

  const cols: Choice[] = useMemo(() => (across === "status" ? SHOWN.map((s) => ({ key: s as string, name: STAT_LABEL[s], icon: s === "late" ? TONE_ICON.late : STATUS_ICON[s] })) : PURPOSES.filter((p) => digs.some((d) => d.purpose === p)).map((p) => ({ key: p as string, name: PURPOSE_LABEL[p], icon: PURPOSE_ICON[p] }))), [across, digs]);
  const cells = useMemo(() => {
    const sums = new Map<string, Cell>();
    for (const d of digs) {
      const row = level === "division" ? wholeOf(CITIES[d.city].division) : level === "city" ? d.city : d.road, col = across === "status" ? statOf(d) : d.purpose, key = `${row}|${col}`;
      sums.set(key, { row, col, value: (sums.get(key)?.value ?? 0) + 1 });
    }
    return [...sums.values()];
  }, [digs, level, across]);

  const map = `/${role}/map`;
  const openToday = days.find((d) => d.date === SAMPLE_TODAY)!.value;
  const waiting = requests.filter((r) => r.status === "waiting").length;
  return (
    <>
      <PageTitle title={placeName(place)} line={`${count(digs.length, "roadwork")} by ${count(new Set(digs.map((d) => d.org_id)).size, "agency", "agencies")} on ${count(new Set(digs.map((d) => `${d.city} ${d.road}`)).size, "road")}${place === "all" ? ` in ${count(new Set(digs.map((d) => d.city)).size, "district")}` : ""}.`}
        action={<Kpis items={[role === "city" ? { name: "Waits for you", value: tasks.length, href: list } : { name: "Want to join", value: waiting, href: "/admin/requests" }, { name: "Open today", value: openToday, href: map }, { name: "Late", value: late, href: `${list}?roadworks.status=late`, bad: true }]} />} />
      <Grid>
        <Section title="From plan to restored road" line="Every week, and what is planned for the next eight." action={<Segmented label="How far back" value={span} onChange={setSpan} choices={SPANS} />}>
          <div className="grid gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,1fr)_13rem]">
            <Composed weeks={WEEKS} now={NOW} from={from} marks={marks} label="Open, approved, started and restored roadworks by week" />
            <dl className="grid grid-cols-2 gap-x-5 border-t pt-2 md:max-xl:grid-cols-4 xl:grid-cols-1 xl:content-between xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">{facts.map((f) => <div key={f.name} className="py-2.5"><dt className="text-sm text-muted">{f.name}</dt><dd className="mt-0.5 text-[1.375rem] leading-7 font-medium tracking-[-0.015em] tabular-nums">{f.value}</dd><dd className="text-[0.8125rem] text-pretty text-muted">{f.line}</dd></div>)}</dl>
          </div>
        </Section>
        {role === "city" ? <TurnCard role="city" span={5} /> : <AdminDesk span={5} />}
        <Section span={7} title="Open roadworks, day by day" line="The red part is past its end date." action={<GoLink href={map} label="Open the planning map" />}><DayBars days={days} today={SAMPLE_TODAY} /></Section>
        <Section span={7} title={{ division: "Divisions", city: "Districts", road: "Busiest roads" }[level]} line={{ division: "Press a division to see its districts.", city: "Press a district to see its roads.", road: "Press a road to open its roadworks." }[level]} action={isCity(place) ? <Button size="sm" onClick={() => setPlace(wholeOf(CITIES[place].division))}>{placeName(wholeOf(CITIES[place].division))}</Button> : division ? <Button size="sm" onClick={() => setPlace("all")}>All divisions</Button> : null}>
          <Ranked rows={ranked} onPick={(key) => { if (level !== "road") setPlace(key as Place); else router.push(`${list}?${new URLSearchParams({ "roadworks.q": key })}`); }} />
          <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1.5 pt-4">{SHOWN.map((s) => <StatusMark key={s} stat={s} className="text-[0.8125rem]" />)}</p>
        </Section>
        <Section span={5} title="All roadworks by status" line={place === "all" ? "The whole country" : placeName(place)}><Donut parts={byStat(digs)} unit="roadworks" onPick={toStatus} /></Section>
        <SavingsCard digs={all} span={12} />
        <Section title={{ division: "Work in each division", city: "Work in each district", road: "Work on each road" }[level]} line="Choose something on the left and see who has the most. Press a bar to open its roadworks." action={<Segmented label="Compare by" value={across} onChange={setAcross} choices={TOPS} />}>
          <ShareBars rows={ranked.map((g) => ({ key: g.key, name: g.name.replace(/ Division$/, "") }))} choices={cols} cells={cells} most={PURPOSES.length} onPick={(row, col) => {
            const query = new URLSearchParams({ [`roadworks.${across}`]: col, ...(level === "road" ? { "roadworks.q": row } : {}) });
            if (level !== "road") setPlace(row as Place);
            router.push(`${list}?${query}`);
          }} />
        </Section>
        <Activity role={role} limit={8} />
      </Grid>
      <DigSheet id={url.get("roadwork")} role={role} onClose={() => setUrl({ roadwork: null })} />
    </>
  );
}
