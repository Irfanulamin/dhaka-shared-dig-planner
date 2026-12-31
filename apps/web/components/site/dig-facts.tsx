"use client";
import { ArrowsMerge, Buildings, CaretRight, MapPin, X } from "@phosphor-icons/react";
import Link from "next/link";
import { NOTE_ICON, PURPOSE_ICON, ToneMark } from "@/components/marks";
import { daysBetween, durationDays } from "@/lib/core/dates";
import { count, NOTE_LABEL, PURPOSE_LABEL } from "@/lib/labels";
import { sharedLengthM } from "@/lib/core/geo";
import { CITIES } from "@/lib/places";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { isPublic, orgName, toneOf, useStore } from "@/lib/store";
import { cn, showDate, showDay } from "@/lib/utils";
import { RoadPicture } from "./road-picture";

/** Who, why, how many days, and from when to when. Nothing else. */
function Facts({ dig }: { dig: Dig }) {
  const orgs = useStore((s) => s.orgs);
  const Purpose = PURPOSE_ICON[dig.purpose];
  const late = toneOf(dig) === "late" ? daysBetween(dig.end_date, SAMPLE_TODAY) : 0;
  return (
    <>
      <p className="font-semibold text-balance">{orgName(orgs, dig.org_id)}</p>
      <p className="mt-0.5 flex gap-1.5 text-sm text-muted"><Purpose size={16} className="mt-0.5 shrink-0" /><span className="text-pretty">{PURPOSE_LABEL[dig.purpose]}, {dig.title.charAt(0).toLowerCase() + dig.title.slice(1)}</span></p>
      <p className="mt-3 text-xl leading-none font-semibold tabular-nums">{count(durationDays(dig.start_date, dig.end_date), "day")}{late ? <span className="ml-2 text-sm font-medium text-late">{count(late, "day")} late</span> : null}</p>
      <p className="mt-1.5 text-sm text-muted tabular-nums">{showDate(dig.start_date)} to {showDate(dig.end_date)}</p>
    </>
  );
}

/** What stands beside the pointer. One spot can hold several digs, so all of them are listed. */
export function DigTip({ digs }: { digs: Dig[] }) {
  if (!digs.length) return null;
  return (
    <div className="w-64 rounded-lg border bg-surface shadow-float">
      {digs.length > 1 ? <p className="border-b px-3.5 py-2 text-sm font-medium">{digs.length} roadworks on this spot</p> : null}
      <div className="divide-y">{digs.slice(0, 3).map((d) => <div key={d.id} className="px-3.5 py-3"><Facts dig={d} /></div>)}</div>
      {digs.length > 3 ? <p className="border-t px-3.5 py-2 text-sm text-muted">Press to see {digs.length - 3} more</p> : null}
    </div>
  );
}

/** The digs that open the same stretch: one shared cut, or lines that run beside each other. Another part of the same road does not count. */
export function sameCut(dig: Dig, digs: Dig[], within: number, atLeast: number): Dig[] {
  return digs.filter((d) => d.id !== dig.id && d.city === dig.city && isPublic(d) && ((dig.merge_id !== null && d.merge_id === dig.merge_id) || (d.road === dig.road && sharedLengthM(dig.line, d.line, within) >= atLeast)))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}

/** The chosen dig, beside its pin: a picture of the road, who digs and until when. `others` open the same stretch. */
export function DigPanel({ dig, others, onPick, onClose, className }: { dig: Dig; others: Dig[]; onPick: (id: string) => void; onClose: () => void; className?: string }) {
  const { digs, notes: all, photos, orgs } = useStore();
  const notes = all.filter((n) => n.dig_id === dig.id);
  const shots = photos.filter((p) => p.dig_id === dig.id);
  const shared = Boolean(dig.merge_id);
  const tone = toneOf(dig), city = CITIES[dig.city].name;
  const late = tone === "late" ? daysBetween(dig.end_date, SAMPLE_TODAY) : 0;
  const when = tone === "planned" ? `From ${showDay(dig.start_date)}` : tone === "finished" ? `Done ${showDay(dig.end_date)}` : `Until ${showDay(dig.end_date)}`;
  const facts = [{ Mark: MapPin, text: city }, { Mark: Buildings, text: orgName(orgs, dig.org_id) }];
  return (
    <section role="dialog" aria-label={`${dig.title} on ${dig.road}`} className={cn("relative flex flex-col p-2", className)}>
      <div className="relative h-28 shrink-0 overflow-hidden rounded-md bg-page max-sm:h-24">
        <RoadPicture dig={dig} all={digs} className="block size-full" />
        <ToneMark tone={tone} className="absolute top-2 left-2 rounded-full bg-surface py-1 pr-2.5 pl-2 text-[0.8125rem] leading-[1.125rem] font-medium" />
      </div>
      <button type="button" aria-label="Close these details" onClick={onClose} className="group absolute top-1 right-1 grid size-11 place-items-center"><span className="grid size-8 place-items-center rounded-full bg-surface transition-colors duration-150 group-hover:bg-soft"><X size={16} /></span></button>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pt-3">
        <h2 className="text-lg leading-6 font-semibold text-balance">{dig.road}</h2>
        <ul className="mt-1.5 grid gap-1 text-sm text-muted">{facts.map(({ Mark, text }) => <li key={text} className="flex gap-2"><Mark size={16} className="mt-0.5 shrink-0" />{text}</li>)}</ul>
        {shots.length ? <div className="mt-3 flex gap-2 overflow-x-auto overscroll-x-contain">{shots.map((p) => (
          <figure key={p.id} className="shrink-0"><img src={p.url} alt={p.stage === "before" ? "The road before the roadwork" : "The road after the repair"} loading="lazy" className="h-24 w-36 rounded-md object-cover" /><figcaption className="mt-1 text-xs text-muted">{p.stage === "before" ? "Before the roadwork" : "After the repair"}</figcaption></figure>
        ))}</div> : null}
        {notes.length ? <ul className="mt-3 grid gap-2 border-t pt-3">{notes.map((n) => { const Mark = NOTE_ICON[n.type]; return <li key={n.id} className="flex gap-2 text-sm text-pretty"><Mark size={16} className="mt-0.5 shrink-0" aria-label={NOTE_LABEL[n.type]} />{n.note}</li>; })}</ul> : null}
        {others.length ? (
          <div className="mt-3 border-t pt-3">
            <h3 className="flex gap-2 text-sm font-medium">{shared ? <ArrowsMerge size={16} className="mt-0.5 shrink-0" /> : null}{shared ? `One cut, shared with ${others.length === 1 ? "1 other agency" : `${others.length} other agencies`}` : `${count(others.length, "other roadwork")} on this same stretch`}</h3>
            <ul className="-mx-2 mt-1">{others.map((d) => (
              <li key={d.id}><button type="button" onClick={() => onPick(d.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-soft pointer-coarse:min-h-12"><span className="min-w-0"><span className="block truncate">{orgName(orgs, d.org_id)}</span><span className="block truncate text-xs text-muted tabular-nums">{showDate(d.start_date)} to {showDate(d.end_date)}</span></span><CaretRight size={14} className="text-muted" /></button></li>
            ))}</ul>
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 pt-3 pb-2">
        <p className="leading-tight font-semibold tabular-nums">{when}{late ? <span className="block text-sm font-medium text-late">{count(late, "day")} late</span> : null}</p>
        <Link href={`/ask?q=${encodeURIComponent(`Who is working on ${dig.road} in ${city}, and until when?`)}`} className="inline-flex min-h-11 items-center rounded-full border bg-surface px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 hover:border-line-strong hover:bg-soft">Ask about it</Link>
      </div>
    </section>
  );
}
