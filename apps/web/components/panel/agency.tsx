"use client";
import { ArrowRight, GitMerge, PencilLine } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Gantt } from "@/components/charts/gantt";
import { Months } from "@/components/charts/months";
import { SharedMetres } from "@/components/charts/shared-metres";
import { Standing } from "@/components/charts/standing";
import { RoadworkMap } from "@/components/map/roadwork-map";
import { PURPOSE_ICON, StatusMark, type Stat } from "@/components/marks";
import { OrgLogo } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { addDays, durationDays } from "@/lib/core/dates";
import type { Status } from "@/lib/core/types";
import { count } from "@/lib/labels";
import { CITIES, covers } from "@/lib/places";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { act, orgName, toneOf, usePlaceRoadworks, useStore, type Pair } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { showDate, showMonth } from "@/lib/utils";
import { ROLE_ICON } from "./handoff";
import { Activity, LIST, SaveCard, statOf, TurnCard, useTasks } from "./desk";
import { RoadworkSheet } from "./roadwork-sheet";
import { RoadworkTable } from "./roadwork-table";
import { Empty, GoLink, Grid, Kpis, PageTitle, Round, Section, Tag } from "./parts";

const NewButton = () => <Tip text="Draw it on the map and check for clashes"><Button asChild kind="primary"><Link href="/agency/roadworks/new"><PencilLine size={18} />Plan a roadwork</Link></Button></Tip>;
const ORDER: Stat[] = ["draft", "in_review", "approved", "late", "working", "restored", "closed"];
const OFF: Status[] = ["draft", "rejected", "cancelled"];

const monthEnd = (day: string) => addDays(`${addDays(`${day.slice(0, 7)}-01`, 32).slice(0, 7)}-01`, -1);

function useMine() {
  const { agency, pairs: all, place, merges } = useStore();
  const every = usePlaceRoadworks();
  const roadworks = useMemo(() => every.filter((d) => d.org_id === agency), [every, agency]);
  const pairs = place === "all" ? all : all.filter((p) => covers(place, p.a.city));
  const sides = (p: Pair) => (p.a.org_id === agency ? [p.a, p.b] as const : [p.b, p.a] as const);
  const mergeOf = (p: Pair) => merges.find((m) => m.roadwork_ids.includes(p.a.id) && m.roadwork_ids.includes(p.b.id));
  return { roadworks, pairs, sides, mergeOf };
}

export function AgencyOverview() {
  const { agency, orgs, merges, rules } = useStore();
  const { roadworks, pairs, sides, mergeOf } = useMine();
  const tasks = useTasks();
  const router = useRouter();
  const [url, setUrl] = useUrlState();
  const open = (id: string) => setUrl({ roadwork: id }, true);
  const amount = (s: Stat) => roadworks.filter((d) => statOf(d) === s).length;

  const months = useMemo(() => {
    const work = roadworks.filter((d) => !OFF.includes(d.status));
    return Array.from({ length: 12 }, (_, i) => {
      const month = new Date(Date.UTC(Number(SAMPLE_TODAY.slice(0, 4)), Number(SAMPLE_TODAY.slice(5, 7)) - 6 + i, 1)).toISOString().slice(0, 10);
      const of = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
      const days = Array.from({ length: of }, (_, d) => addDays(month, d)).filter((day) => work.some((d) => d.start_date <= day && (d.end_date >= day || (statOf(d) === "late" && day <= SAMPLE_TODAY)))).length;
      return { month, days, of };
    });
  }, [roadworks]);

  const shared = merges.find((m) => (m.status === "proposed" || m.status === "accepted") && m.options.length > 0 && roadworks.some((d) => m.roadwork_ids.includes(d.id)));
  const option = shared?.options.find((o) => o.id === shared.chosen);
  const from = addDays(SAMPLE_TODAY, -46);
  const next = roadworks.filter((d) => d.end_date > from && !["closed", "rejected", "cancelled"].includes(d.status)).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const list = LIST.agency;
  return (
    <>
      <PageTitle mark={<OrgLogo org={orgs.find((o) => o.id === agency)} icon={ROLE_ICON.agency} className="size-16 rounded-xl md:size-18" />} title={orgName(orgs, agency)} line="What you have planned, started or finished, and what waits for you."
        action={<Kpis items={[{ name: "Your turn", value: tasks.length, href: list }, { name: "With the city", value: roadworks.filter((d) => d.status === "in_review").length, href: `${list}?roadworks.status=in_review` }, { name: "Late", value: amount("late"), href: `${list}?roadworks.status=late`, bad: true }]} />} />
      <Grid>
        <Section span={7} title="Where your roadworks stand" line={`${count(roadworks.length, "roadwork")}, from draft to closed road`} action={<GoLink href={list} label="Open my roadworks" />}>
          {roadworks.length ? <Standing parts={ORDER.map((s): [Stat, number] => [s, amount(s)]).filter((p) => p[1] > 0)} onPick={(s) => router.push(`${list}?roadworks.status=${s}`)} /> : <Empty><p>Your agency has no roadworks here yet.</p><NewButton /></Empty>}
        </Section>
        <TurnCard role="agency" span={5} />
        <Section span={4} title="Where you meet others" line="Metres of road that another roadwork needs too" action={<GoLink href="/agency/clashes" label="Open clashes" />}>
          {pairs.length ? <SharedMetres rows={[...pairs].sort((a, b) => b.shared_length_m - a.shared_length_m).slice(0, 3).map((p) => { const [mine] = sides(p); return { key: p.key, road: mine.road, metres: p.shared_length_m, line: p.severity === "high" ? "High" : "Low", onPick: () => { const m = mergeOf(p); if (m && m.status !== "declined") router.push(`/agency/merges/${m.id}`); else open(mine.id); } }; })} />
            : <Empty done><p>Nobody else needs your roads now.</p></Empty>}
        </Section>
        <Section span={4} title="Month by month" line="Days with your roadworks on the road"><Months months={months} /></Section>
        {shared && option ? <SaveCard title={`If you share ${roadworks.find((d) => shared.roadwork_ids.includes(d.id))!.road}`} line="One cut for both agencies, estimated" saved={option.days_saved} before={option.days_saved + durationDays(option.start_date, option.end_date)} money={option.money_saved} action={<GoLink dark href={`/agency/merges/${shared.id}`} label="See the weeks" />} />
          : <Section span={4} title="Shared roadworks"><Empty><Round icon={GitMerge} /><p>When another agency plans the same road, the shared weeks show here.</p></Empty></Section>}
        {next.length ? <Section title="Your next months" line="Striped weeks are times without roadworks." action={<div className="flex flex-wrap gap-x-4 gap-y-1">{ORDER.filter((s) => next.some((d) => statOf(d) === s)).map((s) => <StatusMark key={s} stat={s} className="text-[0.8125rem]" />)}</div>}>
          <Gantt from={from} to={addDays(SAMPLE_TODAY, 122)} off={rules.no_work_periods} onPick={open} bars={next.map((d) => ({ id: d.id, name: d.title, icon: PURPOSE_ICON[d.purpose], start: d.start_date, end: statOf(d) === "late" ? SAMPLE_TODAY : d.end_date, stat: statOf(d) }))} />
        </Section> : null}
        <Activity role="agency" />
      </Grid>
      <RoadworkSheet id={roadworks.some((d) => d.id === url.get("roadwork")) ? url.get("roadwork") : null} role="agency" onClose={() => setUrl({ roadwork: null })} />
    </>
  );
}

export function MyRoadworks() {
  const { agency, orgs } = useStore();
  const { roadworks } = useMine();
  return (
    <>
      <PageTitle title="My roadworks" line={`Everything ${orgName(orgs, agency)} has planned, started or finished.`} action={<NewButton />} />
      <RoadworkTable key={agency} rows={roadworks} role="agency" views empty={<><p>Your agency has no roadworks yet.</p><NewButton /></>} />
    </>
  );
}

export function Clashes() {
  const { orgs } = useStore();
  const { roadworks, pairs, sides, mergeOf } = useMine();
  const router = useRouter();
  const lines = useMemo(() => roadworks.filter((d) => pairs.some((p) => p.a.id === d.id || p.b.id === d.id)).map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [roadworks, pairs]);
  const fit = useMemo(() => lines.map((l) => l.line), [lines]);
  const open = async (p: Pair) => { const merge = await act.suggestMerge(p.a.id, p.b.id); if (merge) router.push(`/agency/merges/${merge.id}`); };
  return (
    <>
      <PageTitle title="Clashes" line="Roadworks of yours that meet another plan. The other agency stays hidden until you both say yes to a shared roadwork." />
      {pairs.length ? (
        <Grid>
          <div className="grid content-start gap-3 md:gap-4 lg:col-span-7">{pairs.map((p) => {
            const [mine, other] = sides(p);
            const own = roadworks.find((d) => d.id === mine.id);
            const past = p.kind === "repaired_recently";
            const share = !past && p.severity === "high";
            const known = mergeOf(p);
            const starts = [mine.start_date, other.start_date].sort();
            const ends = [mine.end_date, other.hidden ? monthEnd(other.start_date) : other.end_date].sort();
            const who = other.hidden ? "Another agency" : orgName(orgs, other.org_id);
            return (
              <Section key={p.key}>
                <div className="flex items-start gap-3"><Round icon={own ? PURPOSE_ICON[own.purpose] : GitMerge} />
                  <div className="min-w-0 flex-1"><h2 className="truncate text-[1.0625rem] leading-6 font-semibold">{mine.title}</h2><p className="truncate text-sm text-muted">{mine.road}, {CITIES[mine.city].name}</p></div>
                  <Tag tone={p.severity === "high" ? "warn" : "page"}>{p.severity === "high" ? "High" : "Low"}</Tag></div>
                <div className="my-4"><Gantt from={addDays(starts[0]!, -14)} to={addDays(ends[1]!, 14)} bars={[{ id: mine.id, name: "You", start: mine.start_date, end: mine.end_date, stat: own ? statOf(own) : mine.status }, { id: other.id, name: who, start: other.start_date, end: other.hidden ? monthEnd(other.start_date) : other.end_date, stat: other.status }]} say={(b) => (b.id === other.id && other.hidden ? "some time in this month" : undefined)} /></div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 basis-56 text-sm text-pretty text-muted tabular-nums">{past ? `The road was repaired recently, ${p.shared_length_m} m shared` : `${who}, ${other.hidden ? `some time in ${showMonth(other.start_date)}` : `${showDate(other.start_date)} – ${showDate(other.end_date)}`}, ${p.shared_length_m} m shared`}</p>
                  {share ? <Button kind="primary" onClick={() => void open(p)}>{known?.status === "declined" ? "Suggest it again" : "See the shared roadwork"}<ArrowRight size={16} /></Button>
                    : <Button asChild><Link href={`${LIST.agency}?roadwork=${mine.id}`}>Open my roadwork</Link></Button>}
                </div>
              </Section>
            );
          })}</div>
          <Section span={5} className="self-start p-2! lg:sticky lg:top-18"><RoadworkMap roadworks={lines} fit={fit} onPick={(id) => router.push(`${LIST.agency}?roadwork=${id}`)} className="h-80 rounded-[1.125rem] lg:h-[28rem]" /><p className="p-3 pb-2 text-sm text-pretty text-muted">High means the same stretch of road. Low means the lines only cross.</p></Section>
        </Grid>
      ) : <Section><Empty done><p>None of your roadworks meets another plan.</p><NewButton /></Empty></Section>}
    </>
  );
}
