"use client";
import { Buildings, FlagCheckered, MapPin, MapTrifold, Wrench, type Icon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DayBars } from "@/components/charts/day-bars";
import { FlowMap, type Flow } from "@/components/charts/flow-map";
import { Stream } from "@/components/charts/stream";
import { Select } from "@/components/ui/select";
import { addDays } from "@/lib/core/dates";
import { isLate } from "@/lib/core/lifecycle";
import type { Status } from "@/lib/core/types";
import { count, PURPOSE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { CITIES, CITY_KEYS } from "@/lib/places";
import { orgName, usePlaceDigs, useStore } from "@/lib/store";
import { showTaka } from "@/lib/utils";
import { AdminDesk } from "./admin-desk";
import { Desk } from "./desk";
import { PageTitle, Section } from "./parts";

const REACHED: Status[] = ["in_review", "approved", "digging", "restored", "closed"];
const STEPS = ["Sent in", "Approved", "Dug", "Restored", "Closed"];
const SIDES: { value: string; label: string; icon: Icon }[] = [
  { value: "city", label: "City", icon: MapTrifold }, { value: "agency", label: "Agency", icon: Buildings }, { value: "purpose", label: "Purpose", icon: Wrench }, { value: "road", label: "Road", icon: MapPin }, { value: "status", label: "Status", icon: FlagCheckered },
];

export function Overview({ role }: { role: "city" | "admin" }) {
  const list = role === "city" ? "/city/queue" : "/admin/digs";
  const router = useRouter();
  const { rules, orgs, merges, place, setPlace } = useStore();
  const all = usePlaceDigs();
  const [askedFrom, setFrom] = useState("");
  const [askedTo, setTo] = useState("");
  // The country has too many agencies and roads for one graph, and a single city needs no city side.
  const sides = SIDES.filter((s) => (place === "all" ? ["city", "purpose", "status"] : ["agency", "purpose", "road", "status"]).includes(s.value));
  const usable = (side: string) => sides.some((s) => s.value === side);
  const to = usable(askedTo) ? askedTo : askedFrom === "status" ? "purpose" : "status";
  const from = usable(askedFrom) && askedFrom !== to ? askedFrom : sides.find((s) => s.value !== to)!.value;
  const digs = useMemo(() => all.filter((d) => REACHED.includes(d.status)), [all]);
  const steps = REACHED.map((s, i) => ({ name: STEPS[i]!, value: digs.filter((d) => REACHED.indexOf(d.status) >= i).length, href: `${list}?digs.status=${s}` }));
  const best = merges.filter((m) => m.status !== "declined" && all.some((d) => d.id === m.dig_ids[0])).map((m) => m.options.find((o) => o.id === m.chosen)).filter((o) => o !== undefined);
  const saved = { days: best.reduce((n, o) => n + o.days_saved, 0), money: best.reduce((n, o) => n + o.money_saved, 0) };
  const late = digs.filter((d) => isLate(d, SAMPLE_TODAY));

  const flows = useMemo(() => {
    const read = (d: Dig, side: string) => side === "city" ? CITIES[d.city].name : side === "agency" ? orgName(orgs, d.org_id) : side === "purpose" ? PURPOSE_LABEL[d.purpose] : side === "road" ? d.road : STATUS_LABEL[d.status];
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
  const sideOf = (value: string, other: string) => sides.filter((s) => s.value !== other || s.value === value);

  return (
    <>
      <PageTitle title="Overview" line="How far the digs have come, and what waits for you." />
      <Section title="From plan to closed road" line="Press a step to open its digs.">
        <Stream steps={steps} label="Digs by how far they have come" />
        <p className="border-t px-4 py-3 text-sm text-pretty tabular-nums">
          {count(digs.length, "dig")} by {count(new Set(digs.map((d) => d.org_id)).size, "agency", "agencies")} on {count(new Set(digs.map((d) => `${d.city} ${d.road}`)).size, "road")} in {place === "all" ? count(new Set(digs.map((d) => d.city)).size, "city", "cities") : CITIES[place].name}. {late.length ? `${count(late.length, "dig")} late.` : "None is late."} Shared digs could save an estimated {count(saved.days, "closed day")} and {showTaka(saved.money)} in repairs.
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
            const city = CITY_KEYS.find((c) => CITIES[c].name === (from === "city" ? f.from : to === "city" ? f.to : ""));
            if (city) setPlace(city);
            router.push(`${list}?${query}`);
          }} />
        </section>
        <section className="xl:border-l xl:pl-12"><h2 className="mb-4 text-lg font-semibold">Open digs, day by day</h2><DayBars days={days} today={SAMPLE_TODAY} /></section>
      </div>

      <div className="mt-10">{role === "city" ? <Desk role="city" /> : <AdminDesk />}</div>
    </>
  );
}
