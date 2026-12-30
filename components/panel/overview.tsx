"use client";
import { ArrowRight, Buildings, FlagCheckered, MapPin, Wrench, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DayBars } from "@/components/charts/day-bars";
import { FlowMap, type Flow } from "@/components/charts/flow-map";
import { Stream } from "@/components/charts/stream";
import { StatusMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { addDays } from "@/lib/core/dates";
import { isLate } from "@/lib/core/lifecycle";
import type { Status } from "@/lib/core/types";
import { count, PURPOSE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { clashesOf, labelOf, orgName, useStore } from "@/lib/store";
import { showTaka } from "@/lib/utils";
import { WHY } from "./dig-sheet";
import { PageTitle, Section } from "./parts";

const REACHED: Status[] = ["in_review", "approved", "digging", "restored", "closed"];
const STEPS = ["Sent in", "Approved", "Dug", "Restored", "Closed"];
const SIDES: { value: string; label: string; icon: Icon }[] = [
  { value: "agency", label: "Agency", icon: Buildings }, { value: "purpose", label: "Purpose", icon: Wrench }, { value: "road", label: "Road", icon: MapPin }, { value: "status", label: "Status", icon: FlagCheckered },
];

export function Overview() {
  const router = useRouter();
  const { digs: all, rules, orgs, merges } = useStore();
  const [from, setFrom] = useState("agency");
  const [to, setTo] = useState("status");
  const digs = useMemo(() => all.filter((d) => REACHED.includes(d.status)), [all]);
  const pairs = useMemo(() => clashesOf(all, rules), [all, rules]);
  const steps = REACHED.map((s, i) => ({ name: STEPS[i]!, value: digs.filter((d) => REACHED.indexOf(d.status) >= i).length, href: `/city/queue?digs.status=${s}` }));
  const best = merges.filter((m) => m.status !== "declined").map((m) => m.options.find((o) => o.id === m.chosen)).filter((o) => o !== undefined);
  const saved = { days: best.reduce((n, o) => n + o.days_saved, 0), money: best.reduce((n, o) => n + o.money_saved, 0) };
  const late = digs.filter((d) => isLate(d, SAMPLE_TODAY));

  const flows = useMemo(() => {
    const read = (d: Dig, side: string) => side === "agency" ? orgName(orgs, d.org_id) : side === "purpose" ? PURPOSE_LABEL[d.purpose] : side === "road" ? d.road : STATUS_LABEL[d.status];
    const map = new Map<string, Flow>();
    digs.forEach((d) => {
      const f = { from: read(d, from), to: read(d, to) };
      const key = `${f.from}|${f.to}`;
      map.set(key, { ...f, value: (map.get(key)?.value ?? 0) + 1 });
    });
    return [...map.values()];
  }, [digs, from, to, orgs]);
  const days = useMemo(() => Array.from({ length: 60 }, (_, i) => {
    const date = addDays(SAMPLE_TODAY, i - 29);
    const isLateOn = (d: Dig) => d.end_date < date && date <= SAMPLE_TODAY && isLate(d, SAMPLE_TODAY);
    const open = digs.filter((d) => d.status !== "in_review" && d.start_date <= date && (d.end_date >= date || isLateOn(d)));
    return { date, value: open.length, late: open.filter(isLateOn).length };
  }), [digs]);
  const waiting = digs.filter((d) => d.status === "in_review");
  const sideOf = (value: string, other: string) => SIDES.filter((s) => s.value !== other || s.value === value);

  return (
    <>
      <PageTitle title="Overview" line="How far the digs have come, and what waits for you." />
      <Section title="From plan to closed road" line="Press a step to open its digs.">
        <Stream steps={steps} label="Digs by how far they have come" />
        <p className="border-t px-4 py-3 text-sm text-pretty tabular-nums">
          {count(digs.length, "dig")} by {count(new Set(digs.map((d) => d.org_id)).size, "agency", "agencies")} on {count(new Set(digs.map((d) => d.road)).size, "road")}. {late.length ? `${count(late.length, "dig")} late.` : "None is late."} Shared digs could save an estimated {count(saved.days, "closed day")} and {showTaka(saved.money)} in repairs.
          <span className="text-muted"> The repair rate of {showTaka(rules.repair_rate_bdt_per_m2)} per m² is a placeholder.</span>
        </p>
      </Section>

      <div className="mt-10 grid gap-x-12 gap-y-10 xl:grid-cols-[1.25fr_1fr]">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">What ends where</h2>
            <div className="flex items-center gap-2">
              <Select compact label="Left side" placeholder="Choose one" value={from} onChange={setFrom} choices={sideOf(from, to)} className="w-32" /><span className="text-sm text-muted">to</span>
              <Select compact label="Right side" placeholder="Choose one" value={to} onChange={setTo} choices={sideOf(to, from)} className="w-32" />
            </div>
          </div>
          <FlowMap flows={flows} onPick={(f) => {
            const status = Object.entries(STATUS_LABEL).find(([, name]) => name === (to === "status" ? f.to : from === "status" ? f.from : ""))?.[0];
            const word = [[from, f.from], [to, f.to]].find(([side, name]) => name && (side === "agency" || side === "road"))?.[1];
            const query = new URLSearchParams({ ...(status ? { "digs.status": status } : {}), ...(word ? { "digs.q": word } : {}) });
            router.push(`/city/queue?${query}`);
          }} />
        </section>
        <section className="xl:border-l xl:pl-12"><h2 className="mb-4 text-lg font-semibold">Open digs, day by day</h2><DayBars days={days} today={SAMPLE_TODAY} /></section>
      </div>

      <Section title="Waiting for your decision" line="Sorted by fixed rules. The AI is not connected yet." className="mt-10">
        {waiting.length ? <ul className="divide-y">{waiting.map((d) => (
          <li key={d.id} className="grid items-center gap-x-6 gap-y-2 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_9rem]">
            <div className="min-w-0"><p className="truncate font-medium">{d.title}</p><p className="truncate text-sm text-muted">{orgName(orgs, d.org_id)}, {d.road}</p></div>
            <p className="text-sm text-pretty">{WHY[labelOf(d, pairs, rules).why]}</p>
            <Button asChild wide><Link href={`/city/queue?dig=${d.id}`}>Decide<ArrowRight size={15} /></Link></Button>
          </li>
        ))}</ul> : <p className="flex min-h-28 items-center justify-center gap-3 p-6 text-sm"><StatusMark status="approved" />Every dig has a decision.</p>}
      </Section>
    </>
  );
}
