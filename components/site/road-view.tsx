"use client";
import { ArrowLeft, UsersThree } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo } from "react";
import { DigMap } from "@/components/map/dig-map";
import { Handoff } from "@/components/panel/handoff";
import { NOTE_ICON, PURPOSE_ICON, ToneMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { daysBetween, durationDays } from "@/lib/core/dates";
import { slowdown } from "@/lib/core/slowdown";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { isPublic, orgName, toneOf, useStore } from "@/lib/store";
import { CITIES } from "@/lib/places";
import { cn, showDate } from "@/lib/utils";
import { count, PURPOSE_LABEL, LEVEL_LABEL, NOTE_LABEL } from "@/lib/labels";

export function RoadView({ id }: { id: string }) {
  const { digs, notes: allNotes, orgs } = useStore();
  const dig = digs.find((d) => d.id === id && isPublic(d));
  const line = useMemo(() => (dig ? [{ id: dig.id, line: dig.line, tone: toneOf(dig) }] : []), [dig]);

  if (!dig) {
    return (
      <main className="mx-auto grid min-h-svh max-w-6xl content-center justify-items-start gap-2 px-5 pt-20">
        <h1 className="text-3xl font-semibold">This dig is not public</h1>
        <p className="text-muted">It may still be waiting for approval, or the link is wrong.</p>
        <Button asChild className="mt-3"><Link href="/map"><ArrowLeft size={16} /><span>Back to the map</span></Link></Button>
      </main>
    );
  }

  const tone = toneOf(dig);
  const notes = allNotes.filter((n) => n.dig_id === dig.id);
  const partners = dig.merge_id ? digs.filter((d) => d.merge_id === dig.merge_id && isPublic(d)) : [];
  const total = durationDays(dig.start_date, dig.end_date);
  const day = Math.min(total, Math.max(0, daysBetween(dig.start_date, SAMPLE_TODAY) + 1));
  const Purpose = PURPOSE_ICON[dig.purpose];
  const level = (peak: boolean) => LEVEL_LABEL[slowdown(dig.lanes_closed, dig.total_lanes, peak).level];
  const title = tone === "planned" ? `What is planned on ${dig.road}` : tone === "finished" ? `What was done on ${dig.road}` : `Why ${dig.road} is dug up`;
  const facts = [
    { name: "City", value: CITIES[dig.city].name },
    { name: "Who is working", value: orgName(orgs, dig.org_id) },
    { name: "What for", value: <span className="inline-flex items-center gap-2"><Purpose size={18} />{PURPOSE_LABEL[dig.purpose]}</span> },
    { name: "Dates", value: `${showDate(dig.start_date)} – ${showDate(dig.end_date)}` },
    { name: "Delay", value: tone === "late" ? `${count(daysBetween(dig.end_date, SAMPLE_TODAY), "day")} late` : "On time" },
  ];

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-4 pt-24 pb-16 sm:px-6">
      <Link href={`/map?city=${dig.city}`} className="inline-flex h-9 items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><ArrowLeft size={16} /><span>{`Back to the map of ${CITIES[dig.city].name}`}</span></Link>
      <div className="mt-2 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
        <div>
          <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.875rem)] leading-[1.12] font-semibold tracking-tight">{title}</h1>
          <ToneMark tone={tone} className="mt-4 text-base font-medium" />
          {tone === "digging" ? (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-digging" style={{ width: `${(day / total) * 100}%` }} /></div>
              <p className="mt-1.5 text-sm text-muted tabular-nums">{`Day ${day} of ${total}`}</p>
            </div>
          ) : null}
          <div className="mt-6"><Handoff dig={dig} /></div>
          <dl className="mt-3 divide-y border-y">
            {facts.map((f) => <div key={f.name} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-3"><dt className="text-muted">{f.name}</dt><dd className="font-medium tabular-nums">{f.value}</dd></div>)}
            <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-3">
              <dt className="text-muted">Expected slowdown</dt>
              <dd><span className="font-medium">{level(false)}</span><span className="block text-sm">{`At peak hours: ${level(true)}`}</span><span className="mt-1 block text-sm text-pretty text-muted">{`Estimated from lanes closed: ${dig.lanes_closed} of ${dig.total_lanes}. This is not live traffic.`}</span></dd>
            </div>
          </dl>
          {partners.length > 1 ? (
            <div className="mt-5 flex gap-3 rounded-lg bg-highlight p-4"><UsersThree size={22} className="shrink-0" /><div><p className="font-semibold">This is a shared dig</p><p className="text-sm text-balance">{`${partners.length} agencies use one opening, so the road is cut once.`}</p></div></div>
          ) : null}
        </div>
        <div>
          <DigMap digs={line} fit={[dig.line]} className="h-[24rem] rounded-xl border lg:h-[30rem]" />
          <h2 className="mt-7 text-lg font-semibold">Notes from the community</h2>
          {notes.length ? (
            <ul className="mt-2 divide-y">{notes.map((n) => { const Mark = NOTE_ICON[n.type]; return <li key={n.id} className="flex gap-3 py-3"><Mark size={20} className="mt-0.5 shrink-0" /><div><p className="font-medium">{NOTE_LABEL[n.type]}</p><p className="text-pretty text-muted">{n.note}</p></div></li>; })}</ul>
          ) : <p className={cn("mt-2 text-muted")}>No community group has added a note yet.</p>}
        </div>
      </div>
      <p className="mt-10 text-sm text-muted">This is a design preview. All digs are invented.</p>
    </main>
  );
}
