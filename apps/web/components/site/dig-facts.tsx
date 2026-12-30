"use client";
import { ArrowsMerge, CaretRight, X } from "@phosphor-icons/react";
import { NOTE_ICON, PURPOSE_ICON, ToneMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { daysBetween, durationDays } from "@/lib/core/dates";
import { count, NOTE_LABEL, PURPOSE_LABEL } from "@/lib/labels";
import { CITIES } from "@/lib/places";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { isPublic, orgName, toneOf, useStore } from "@/lib/store";
import { cn, showDate } from "@/lib/utils";

/** Who, why, how many days, and from when to when. Nothing else. */
function Facts({ dig, large }: { dig: Dig; large?: boolean }) {
  const orgs = useStore((s) => s.orgs);
  const Purpose = PURPOSE_ICON[dig.purpose];
  const late = toneOf(dig) === "late" ? daysBetween(dig.end_date, SAMPLE_TODAY) : 0;
  return (
    <>
      <p className={cn("font-semibold text-balance", large && "text-lg leading-snug")}>{orgName(orgs, dig.org_id)}</p>
      <p className="mt-0.5 flex gap-1.5 text-sm text-muted"><Purpose size={16} className="mt-0.5 shrink-0" /><span className="text-pretty">{PURPOSE_LABEL[dig.purpose]}, {dig.title.charAt(0).toLowerCase() + dig.title.slice(1)}</span></p>
      <p className={cn("leading-none font-semibold tabular-nums", large ? "mt-5 text-3xl" : "mt-3 text-xl")}>{count(durationDays(dig.start_date, dig.end_date), "day")}{late ? <span className="ml-2 text-sm font-medium text-late">{count(late, "day")} late</span> : null}</p>
      <p className="mt-1.5 text-sm text-muted tabular-nums">{showDate(dig.start_date)} to {showDate(dig.end_date)}</p>
    </>
  );
}

/** What stands beside the pointer. One spot can hold several digs, so all of them are listed. */
export function DigTip({ digs }: { digs: Dig[] }) {
  if (!digs.length) return null;
  return (
    <div className="w-64 rounded-lg border bg-surface shadow-float">
      {digs.length > 1 ? <p className="border-b px-3.5 py-2 text-sm font-medium">{digs.length} digs on this spot</p> : null}
      <div className="divide-y">{digs.slice(0, 3).map((d) => <div key={d.id} className="px-3.5 py-3"><Facts dig={d} /></div>)}</div>
      {digs.length > 3 ? <p className="border-t px-3.5 py-2 text-sm text-muted">Press to see {digs.length - 3} more</p> : null}
    </div>
  );
}

/** The chosen dig, on top of the map. `here` are the other digs that lay under the pointer. */
export function DigPanel({ dig, here, onPick, onClose, className }: { dig: Dig; here: string[]; onPick: (id: string) => void; onClose: () => void; className?: string }) {
  const { digs, notes: all, photos, orgs } = useStore();
  const notes = all.filter((n) => n.dig_id === dig.id);
  const shots = photos.filter((p) => p.dig_id === dig.id);
  const others = digs.filter((d) => d.id !== dig.id && isPublic(d) && (here.includes(d.id) || (d.road === dig.road && d.city === dig.city))).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const shared = dig.merge_id ? others.filter((d) => d.merge_id === dig.merge_id).length : 0;
  return (
    <aside aria-label={`${dig.title} on ${dig.road}`} className={cn("flex flex-col overflow-hidden rounded-lg border bg-surface shadow-float", className)}>
      <header className="flex shrink-0 items-center gap-2 py-1.5 pr-1.5 pl-4">
        <h2 className="min-w-0 flex-1 truncate text-sm text-muted">{dig.road}, {CITIES[dig.city].name}</h2>
        <ToneMark tone={toneOf(dig)} />
        <Button kind="ghost" size="icon" aria-label="Close these details" onClick={onClose}><X size={18} /></Button>
      </header>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <Facts dig={dig} large />
        <p className="mt-4 text-sm">{dig.lanes_closed ? `${dig.lanes_closed} of ${dig.total_lanes} lanes closed` : "All lanes stay open"}</p>
        {shared ? <p className="mt-3 flex gap-2 rounded-md bg-highlight p-2.5 text-sm text-balance"><ArrowsMerge size={18} className="mt-0.5 shrink-0" />A shared dig: {shared + 1} agencies use one opening.</p> : null}
        {shots.length ? <div className="mt-4 flex gap-2 overflow-x-auto overscroll-x-contain">{shots.map((p) => (
          <figure key={p.id} className="shrink-0"><img src={p.url} alt={p.stage === "before" ? "The road before the dig" : "The road after the repair"} loading="lazy" className="h-28 w-40 rounded-md object-cover" /><figcaption className="mt-1 text-xs text-muted">{p.stage === "before" ? "Before the dig" : "After the repair"}</figcaption></figure>
        ))}</div> : null}
        {notes.length ? <ul className="mt-4 grid gap-2.5">{notes.map((n) => { const Mark = NOTE_ICON[n.type]; return <li key={n.id} className="flex gap-2 text-sm text-pretty"><Mark size={18} className="mt-0.5 shrink-0" aria-label={NOTE_LABEL[n.type]} />{n.note}</li>; })}</ul> : null}
        {others.length ? (
          <div className="mt-4 border-t pt-3">
            <h3 className="text-sm font-medium">{count(others.length, "other dig")} here</h3>
            <ul className="-mx-2 mt-1">{others.map((d) => (
              <li key={d.id}><button type="button" onClick={() => onPick(d.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-soft pointer-coarse:min-h-12"><span className="min-w-0"><span className="block truncate">{orgName(orgs, d.org_id)}</span><span className="block truncate text-xs text-muted tabular-nums">{showDate(d.start_date)} to {showDate(d.end_date)}</span></span><CaretRight size={14} className="text-muted" /></button></li>
            ))}</ul>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
