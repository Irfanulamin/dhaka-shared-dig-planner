"use client";
import { ArrowsMerge, Buildings, CaretRight, MapPin, X } from "@phosphor-icons/react";
import Link from "next/link";
import { NOTE_ICON, ToneMark } from "@/components/marks";
import { daysBetween } from "@/lib/core/dates";
import { count, NOTE_LABEL } from "@/lib/labels";
import { sharedLengthM } from "@/lib/core/geo";
import { CITIES } from "@/lib/places";
import { SAMPLE_TODAY, type Roadwork } from "@/lib/sample/data";
import { isPublic, orgName, toneOf, useStore } from "@/lib/store";
import { cn, showDate, showDay } from "@/lib/utils";
import { OrgLogo } from "@/components/ui/avatar";
import { RoadPicture } from "./road-picture";

/** The roadworks that open the same stretch: one shared cut, or lines that run beside each other. Another part of the same road does not count. */
export function sameCut(roadwork: Roadwork, roadworks: Roadwork[], within: number, atLeast: number): Roadwork[] {
  return roadworks.filter((d) => d.id !== roadwork.id && d.city === roadwork.city && isPublic(d) && ((roadwork.merge_id !== null && d.merge_id === roadwork.merge_id) || (d.road === roadwork.road && sharedLengthM(roadwork.line, d.line, within) >= atLeast)))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}

/** The chosen roadwork, beside its pin: a picture of the road, who works there and until when. `others` open the same stretch. */
export function RoadworkPanel({ roadwork, others, onPick, onClose, className }: { roadwork: Roadwork; others: Roadwork[]; onPick: (id: string) => void; onClose: () => void; className?: string }) {
  const { roadworks, notes: all, photos, orgs } = useStore();
  const notes = all.filter((n) => n.roadwork_id === roadwork.id);
  const shots = photos.filter((p) => p.roadwork_id === roadwork.id);
  const shared = Boolean(roadwork.merge_id);
  const tone = toneOf(roadwork), city = CITIES[roadwork.city].name;
  const late = tone === "late" ? daysBetween(roadwork.end_date, SAMPLE_TODAY) : 0;
  const when = tone === "planned" ? `From ${showDay(roadwork.start_date)}` : tone === "finished" ? `Done ${showDay(roadwork.end_date)}` : `Until ${showDay(roadwork.end_date)}`;
  const org = orgs.find((o) => o.id === roadwork.org_id);
  return (
    <section role="dialog" aria-label={`${roadwork.title} on ${roadwork.road}`} className={cn("relative flex flex-col p-2", className)}>
      <div className="relative h-28 shrink-0 overflow-hidden rounded-md bg-page max-sm:h-24">
        <RoadPicture roadwork={roadwork} all={roadworks} className="block size-full" />
        <ToneMark tone={tone} className="absolute top-2 left-2 rounded-full bg-surface py-1 pr-2.5 pl-2 text-[0.8125rem] leading-[1.125rem] font-medium" />
      </div>
      <button type="button" aria-label="Close these details" onClick={onClose} className="group absolute top-1 right-1 grid size-11 place-items-center"><span className="grid size-8 place-items-center rounded-full bg-surface transition-colors duration-150 group-hover:bg-soft"><X size={16} /></span></button>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pt-3">
        <h2 className="text-lg leading-6 font-semibold text-balance">{roadwork.road}</h2>
        <ul className="mt-1.5 grid gap-1 text-sm text-muted"><li className="flex gap-2"><span className="grid w-7 shrink-0 place-items-center"><MapPin size={16} /></span>{city}</li><li className="flex items-center gap-2"><OrgLogo org={org} icon={Buildings} className="size-7 rounded-md" /><span className="min-w-0 text-foreground">{orgName(orgs, roadwork.org_id)}</span></li></ul>
        {shots.length ? <div className="mt-3 flex gap-2 overflow-x-auto overscroll-x-contain">{shots.map((p) => (
          <figure key={p.id} className="shrink-0"><img src={p.url} alt={p.stage === "before" ? "The road before the roadwork" : "The road after the repair"} loading="lazy" className="h-24 w-36 rounded-md object-cover" /><figcaption className="mt-1 text-xs text-muted">{p.stage === "before" ? "Before the roadwork" : "After the repair"}</figcaption></figure>
        ))}</div> : null}
        {notes.length ? <ul className="mt-3 grid gap-2 border-t pt-3">{notes.map((n) => { const Mark = NOTE_ICON[n.type]; return <li key={n.id} className="flex gap-2 text-sm text-pretty"><Mark size={16} className="mt-0.5 shrink-0" aria-label={NOTE_LABEL[n.type]} />{n.note}</li>; })}</ul> : null}
        {others.length ? (
          <div className="mt-3 border-t pt-3">
            <h3 className="flex gap-2 text-sm font-medium">{shared ? <ArrowsMerge size={16} className="mt-0.5 shrink-0" /> : null}{shared ? `One cut, shared with ${others.length === 1 ? "1 other agency" : `${others.length} other agencies`}` : `${count(others.length, "other roadwork")} on this same stretch`}</h3>
            <ul className="-mx-2 mt-1">{others.map((d) => (
              <li key={d.id}><button type="button" onClick={() => onPick(d.id)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-soft pointer-coarse:min-h-12"><OrgLogo org={orgs.find((o) => o.id === d.org_id)} icon={Buildings} className="size-8" /><span className="min-w-0"><span className="block truncate">{orgName(orgs, d.org_id)}</span><span className="block truncate text-xs text-muted tabular-nums">{showDate(d.start_date)} to {showDate(d.end_date)}</span></span><CaretRight size={14} className="text-muted" /></button></li>
            ))}</ul>
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 pt-3 pb-2">
        <p className="leading-tight font-semibold tabular-nums">{when}{late ? <span className="block text-sm font-medium text-late">{count(late, "day")} late</span> : null}</p>
        <Link href={`/ask?q=${encodeURIComponent(`Who is working on ${roadwork.road} in ${city}, and until when?`)}`} className="inline-flex min-h-11 items-center rounded-full border bg-surface px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 hover:border-line-strong hover:bg-soft">Ask about it</Link>
      </div>
    </section>
  );
}
