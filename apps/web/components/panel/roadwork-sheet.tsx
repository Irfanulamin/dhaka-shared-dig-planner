"use client";
import { ArrowRight, CheckCircle, GitMerge, Prohibit, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { RoadworkMap } from "@/components/map/roadwork-map";
import { NOTE_ICON, STAT_LABEL } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DateField, RangeField } from "@/components/ui/date-field";
import { SelectField, TextArea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { Tip } from "@/components/ui/tooltip";
import { addDays, durationDays } from "@/lib/core/dates";
import { isLate } from "@/lib/core/lifecycle";
import type { Status } from "@/lib/core/types";
import { count, NOTE_LABEL, PURPOSE_LABEL } from "@/lib/labels";
import { NOTE_TYPES, SAMPLE_TODAY, type Roadwork, type NoteType, type Role } from "@/lib/sample/data";
import { CITIES } from "@/lib/places";
import { act, labelOf, orgName, toneOf, useBase, useStore, type Pair } from "@/lib/store";
import { turnOf } from "@/lib/turn";
import { toast } from "@/lib/toast";
import { cn, showDate, showMonth } from "@/lib/utils";
import { RiskPanel } from "@/components/ai/risk";
import { Handoff } from "./handoff";
import { eventIcon, statOf } from "./desk";
import { Empty, ListRow, Note, Rows } from "./parts";

const PATH: { status: Status; name: string }[] = [{ status: "draft", name: "Draft" }, { status: "in_review", name: "In review" }, { status: "approved", name: "Approved" }, { status: "working", name: "Working" }, { status: "restored", name: "Restored" }, { status: "closed", name: "Closed" }];
export const WHY: Record<string, string> = {
  repaired: "This road was repaired less than the allowed gap ago. Cutting it again would undo that work.", latest: "The end date is later than the agency's own limit.", no_work: "The dates fall into a period when roadworks are not allowed.",
  high: "Another agency plans to open the same stretch. One shared roadwork would do.", low: "Another roadwork only crosses this one, so both can go ahead.", clear: "Nothing clashes and nothing is missing.",
};

/** Six steps. Done is dark green, now is bright green, and late or stopped is red. */
function StatusPath({ roadwork }: { roadwork: Roadwork }) {
  const stat = statOf(roadwork);
  const found = PATH.findIndex((p) => p.status === roadwork.status);
  const at = found < 0 ? 1 : found;
  const bad = found < 0 || stat === "late";
  return (
    <ol aria-label="Progress" className="grid grid-cols-6 gap-1">
      {PATH.map((p, i) => (
        <li key={p.status} aria-current={i === at ? "step" : undefined} className="min-w-0">
          <span className="block h-1.5 overflow-hidden rounded-full bg-page"><span className={cn("block h-full origin-left rounded-full transition-[scale,background-color] duration-500 ease-out", i > at ? "scale-x-0" : "scale-x-100", i < at || roadwork.status === "closed" ? "bg-primary" : bad ? "bg-late" : "bg-brand")} /></span>
          <span className={cn("mt-1.5 block truncate text-xs", i === at ? "font-semibold" : "text-muted max-sm:invisible")}>{i === at && bad ? STAT_LABEL[stat] : p.name}</span>
        </li>
      ))}
    </ol>
  );
}

export function ClashRow({ pair, mine }: { pair: Pair; mine: string }) {
  const orgs = useStore((s) => s.orgs);
  const other = pair.a.id === mine ? pair.b : pair.a;
  const past = pair.kind === "repaired_recently";
  const hide = other.hidden;
  return (
    <div className="flex min-w-0 flex-1 basis-60 gap-3 text-sm">
      <WarningCircle size={20} weight="fill" className={cn("mt-px shrink-0", pair.severity === "high" ? "text-late" : "text-amber")} />
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold">{past ? "This road was repaired recently" : hide ? "Another agency plans work here" : `${orgName(orgs, other.org_id)}: ${other.title}`}</p>
        <p className="text-muted tabular-nums">{hide && !past ? showMonth(other.start_date) : `${showDate(other.start_date)} – ${showDate(other.end_date)}`}, {pair.shared_length_m} m shared, {pair.severity === "high" ? "high" : "low"} clash</p>
      </div>
    </div>
  );
}

function DelayForm({ roadwork, onDone }: { roadwork: Roadwork; onDone: () => void }) {
  const [end, setEnd] = useState(addDays(roadwork.end_date < SAMPLE_TODAY ? SAMPLE_TODAY : roadwork.end_date, 7));
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const wrongEnd = !end || end <= roadwork.end_date;
  return (
    <form className="grid gap-1" onSubmit={async (e) => {
      e.preventDefault();
      setTried(true);
      if (wrongEnd || reason.trim().length < 5) return;
      const result = await act.delay(roadwork.id, end, reason.trim());
      if (!result) return;
      const { others } = result;
      const back = others.filter((m) => m.back_to_review);
      toast.info("Delay reported", others.length ? `${others.map((m) => m.title).join(", ").replace(/^./, (c) => c.toUpperCase())} moved too.${back.length ? ` ${count(back.length, "roadwork")} went back to review.` : ""}` : "No other roadwork had to move.");
      onDone();
    }}>
      <DateField label="New end date" placeholder="Choose a date" value={end} min={addDays(roadwork.end_date, 1)} onChange={setEnd} error={tried && wrongEnd ? `Choose a day after ${showDate(roadwork.end_date)}` : undefined} hint="Later roadworks on this stretch move with it" />
      <TextArea label="Why is it late?" placeholder="For example: an old pipe was found under the footpath" value={reason} onChange={(e) => setReason(e.target.value)} error={tried && reason.trim().length < 5 ? "Say in a few words what happened" : undefined} />
      <div className="flex gap-2"><Button type="submit" kind="primary">Report the delay</Button><Button kind="ghost" onClick={onDone}>Keep the date</Button></div>
    </form>
  );
}

function NoteForm({ roadwork }: { roadwork: Roadwork }) {
  const [type, setType] = useState("");
  const [note, setNote] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tried, setTried] = useState(false);
  const badDates = Boolean(from) !== Boolean(to) || from > to;
  return (
    <form className="grid gap-1 border-t pt-4" onSubmit={async (e) => {
      e.preventDefault();
      setTried(true);
      if (!type || note.trim().length < 10 || badDates) return;
      if (!(await act.addNote({ roadwork_id: roadwork.id, type: type as NoteType, note: note.trim(), ...(from ? { avoid_from: from, avoid_to: to } : {}) }))) return;
      toast.success("Note added", "The agency sees it, and a shared roadwork keeps clear of these dates.");
      setType(""); setNote(""); setFrom(""); setTo(""); setTried(false);
    }}>
      <SelectField label="What is it about?" placeholder="Choose one" value={type} onChange={setType} choices={NOTE_TYPES.map((n) => ({ value: n, label: NOTE_LABEL[n], icon: NOTE_ICON[n] }))} error={tried && !type ? "Choose what the note is about" : undefined} />
      <TextArea label="What should the crew know?" placeholder="For example: the clinic's ramp must stay free" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} error={tried && note.trim().length < 10 ? "Write at least a short sentence" : undefined} />
      <RangeField label="Days to avoid (optional)" placeholder="Choose the first and the last day" from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); }} error={tried && badDates ? "Choose the last day too, or clear both" : undefined} />
      <Button type="submit" kind="primary" className="w-fit">Add this note</Button>
    </form>
  );
}

export function RoadworkSheet({ id, role, onClose }: { id: string | null; role: Role; onClose: () => void }) {
  const roadworks = useStore((s) => s.roadworks);
  // The last roadwork stays while the sheet slides out, so it never goes empty.
  const [last, setLast] = useState<string | null>(id);
  if (id && id !== last) setLast(id);
  const roadwork = roadworks.find((d) => d.id === (id ?? last));
  if (!roadwork) return null;
  return <Open key={roadwork.id} roadwork={roadwork} role={role} open={Boolean(id)} onClose={onClose} />;
}

function Open({ roadwork, role, open, onClose }: { roadwork: Roadwork; role: Role; open: boolean; onClose: () => void }) {
  const { pairs, rules, notes: allNotes, orgs, merges, me } = useStore();
  const turn = turnOf(roadwork, useBase());
  const router = useRouter();
  const [tab, setTab] = useState("roadwork");
  const [form, setForm] = useState<"delay" | "reject" | "again" | null>(null);
  const [reason, setReason] = useState("");
  const mine = pairs.filter((p) => p.a.id === roadwork.id || p.b.id === roadwork.id);
  const notes = allNotes.filter((n) => n.roadwork_id === roadwork.id);
  const merge = merges.find((m) => m.roadwork_ids.includes(roadwork.id) && m.status !== "declined");
  const advice = labelOf(roadwork, pairs, rules);
  const line = useMemo(() => [{ id: roadwork.id, line: roadwork.line, tone: toneOf(roadwork) }], [roadwork]);
  const fit = useMemo(() => [roadwork.line], [roadwork.line]);
  const go = (to: Status) => () => act.move(roadwork.id, to, "", true);
  const ask = async (other: string) => {
    const m = await act.suggestMerge(roadwork.id, other);
    if (!m) return;
    if (role === "agency") router.push(`/agency/merges/${m.id}`); else toast.success("Shared roadwork suggested", "Both agencies can now answer.");
  };

  const footer = role === "admin" ? <p className="text-sm text-muted">The agency and the city office act on this roadwork. You can only look.</p> : (
    <div className="flex flex-wrap items-center gap-2">
      {role === "agency" ? (
        <>
          {roadwork.status === "draft" ? <ConfirmButton label="Send for review" done="Sent" onConfirm={go("in_review")} /> : null}
          {roadwork.status === "approved" ? <ConfirmButton label="The work has started" done="Started" onConfirm={go("working")} /> : null}
          {roadwork.status === "working" ? <ConfirmButton label="The road is restored" done="Restored" onConfirm={go("restored")} /> : null}
          {roadwork.status === "approved" || roadwork.status === "working" ? <Tip text="Move the end date and every roadwork that depends on it"><Button onClick={() => { setTab("roadwork"); setForm("delay"); }}>Report a delay</Button></Tip> : null}
          {["draft", "in_review", "approved"].includes(roadwork.status) ? <ConfirmButton tone="danger" label="Cancel this roadwork" done="Cancelled" className="ml-auto" onConfirm={go("cancelled")} /> : null}
          {["restored", "closed", "rejected", "cancelled"].includes(roadwork.status) ? <p className="text-sm text-muted">Nothing left to do here.</p> : null}
        </>
      ) : !me?.cities.includes(roadwork.city) && ["in_review", "restored"].includes(roadwork.status) ? (
        <p className="text-sm text-pretty">Only {CITIES[roadwork.city].office} can decide about this road.</p>
      ) : merge?.status === "accepted" ? (
        <><p className="mr-auto text-sm">Both agencies said yes.</p><ConfirmButton label="Approve the shared roadwork" done="Approved" onConfirm={() => act.approveMerge(merge.id)} /></>
      ) : roadwork.status === "in_review" ? (
        <><ConfirmButton label="Approve this roadwork" done="Approved" onConfirm={go("approved")} /><Button className="text-late" onClick={() => { setTab("roadwork"); setForm("reject"); }}>Reject with a reason</Button></>
      ) : roadwork.status === "restored" ? <><ConfirmButton label="Close, the repair is good" done="Closed" onConfirm={go("closed")} /><Tip text="The crew has to repair the road again"><Button className="text-late" onClick={() => { setTab("roadwork"); setForm("again"); }}>The repair is bad</Button></Tip></>
        : <p className="text-sm text-muted">No decision is waiting.</p>}
    </div>
  );

  return (
    <Sheet desk open={open} onClose={onClose} title={roadwork.title} description={`${roadwork.road}, ${CITIES[roadwork.city].name}, ${orgName(orgs, roadwork.org_id)}`} closeLabel="Close the details" footer={footer}>
      <StatusPath roadwork={roadwork} />
      <div className="mt-5"><Segmented label="Parts of this roadwork" value={tab} onChange={setTab} choices={[{ value: "roadwork", label: "Roadwork" }, ...(role === "city" && me?.cities.includes(roadwork.city) ? [{ value: "risk", label: "Risks" }] : []), { value: "clashes", label: `Clashes ${mine.length}` }, { value: "notes", label: `Notes ${notes.length}` }, { value: "history", label: "History" }]} /></div>
      <div key={tab} className="mt-5 min-h-[26rem] animate-[fade-in_0.5s_var(--ease-out)]">
        {tab === "roadwork" ? (
          <div className="grid gap-4">
            {role === "agency" && merge?.status === "proposed" ? <Note icon={GitMerge} tone="good" title="Another agency plans the same stretch">A shared roadwork waits for an answer. <Link className="font-medium text-foreground underline underline-offset-4" href={`/agency/merges/${merge.id}`}>See the weeks</Link></Note> : null}
            {roadwork.reason ? <Note icon={Prohibit} title="The reason">{roadwork.reason}</Note> : null}
            {isLate(roadwork, SAMPLE_TODAY) ? <Note icon={WarningCircle} tone="bad" title="Past its end date">The road is not restored yet.</Note> : null}
            <RoadworkMap roadworks={line} fit={fit} className="h-48 rounded-[1.125rem]" />
            <div>
              {form === "delay" ? <DelayForm roadwork={roadwork} onDone={() => setForm(null)} /> : form === "again" ? (
                <form className="grid gap-1" onSubmit={async (e) => { e.preventDefault(); if (reason.trim().length < 5 || !(await act.move(roadwork.id, "working", reason.trim()))) return; setForm(null); setReason(""); toast.info("Sent back to the crew", "The agency sees what is wrong."); }}>
                  <TextArea label="What is wrong with the repair?" placeholder="For example: the patch has sunk beside the bus stop" value={reason} onChange={(e) => setReason(e.target.value)} hint="The agency reads this. Write at least a few words." />
                  <div className="flex gap-2"><Button type="submit" className="text-late">Send it back</Button><Button kind="ghost" onClick={() => setForm(null)}>Keep it as it is</Button></div>
                </form>
              ) : form === "reject" ? (
                <form className="grid gap-1" onSubmit={async (e) => { e.preventDefault(); if (reason.trim().length < 5 || !(await act.move(roadwork.id, "rejected", reason.trim()))) return; setForm(null); toast.info("Roadwork rejected", "The agency sees your reason."); }}>
                  <TextArea label="Why is it rejected?" placeholder="For example: the road was repaired in December" value={reason} onChange={(e) => setReason(e.target.value)} hint="The agency reads this. Write at least a few words." />
                  <div className="flex gap-2"><Button type="submit" className="text-late">Reject this roadwork</Button><Button kind="ghost" onClick={() => setForm(null)}>Keep it in review</Button></div>
                </form>
              ) : (
                <>
                  {role === "city" && roadwork.status === "in_review" && merge?.status !== "accepted" ? (
                    <div className="mb-3"><Note icon={{ ready: CheckCircle, merge: GitMerge, fix: WarningCircle }[advice.label]} tone={{ ready: "good", merge: "good", fix: "bad" }[advice.label] as "good" | "bad"} title={{ ready: "Ready to approve", merge: "Should be one shared roadwork", fix: "Needs fixing first" }[advice.label]}>
                      <p>{WHY[advice.why]}</p>
                      <Button size="sm" className="mt-2.5 text-foreground" onClick={() => setTab("risk")}>What could go wrong?</Button>
                    </Note></div>
                  ) : null}
                  <Rows items={[
                    { name: "Purpose", value: PURPOSE_LABEL[roadwork.purpose] },
                    { name: "Dates", value: `${showDate(roadwork.start_date)} – ${showDate(roadwork.end_date)}` },
                    { name: "Working time", value: count(durationDays(roadwork.start_date, roadwork.end_date), "day") },
                    { name: "Can move between", value: `${showDate(roadwork.earliest_start)} and ${showDate(roadwork.latest_end)}` },
                    { name: "Depth and width", value: `${roadwork.depth_m} m deep, ${roadwork.width_m} m wide` },
                    { name: "Lanes closed", value: `${roadwork.lanes_closed} of ${roadwork.total_lanes}` },
                    ...(turn ? [{ name: "Acts next", value: turn.who === "city" ? CITIES[roadwork.city].office : turn.org?.startsWith("not:") ? "The other agency" : orgName(orgs, roadwork.org_id) }] : []),
                  ]} />
                </>
              )}
            </div>
          </div>
        ) : tab === "risk" ? <RiskPanel roadwork={roadwork} /> : tab === "clashes" ? (
          mine.length ? (
            <ul className="grid gap-2.5">{mine.map((p) => {
              const other = p.a.id === roadwork.id ? p.b : p.a;
              return (
                <li key={p.key} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-soft p-3.5">
                  <ClashRow pair={p} mine={roadwork.id} />
                  {p.kind === "plans" && p.severity === "high" && role !== "admin" ? <Button size="sm" onClick={() => void ask(other.id)}>{role === "agency" ? "See the shared roadwork" : "Ask both to share"}<ArrowRight size={14} /></Button> : null}
                </li>
              );
            })}</ul>
          ) : <Empty done><p>No clash with any other roadwork.</p></Empty>
        ) : tab === "notes" ? (
          <div className="grid gap-4">
            {notes.length ? <ul className="grid gap-2.5">{notes.map((n) => <li key={n.id}><Note icon={NOTE_ICON[n.type]} title={NOTE_LABEL[n.type]}><p>{n.note}</p>{n.avoid_from && n.avoid_to ? <p className="mt-1 font-medium text-foreground tabular-nums">Avoid {showDate(n.avoid_from)} – {showDate(n.avoid_to)}</p> : null}</Note></li>)}</ul> : <Empty><p>No note yet. City officers add schools, hospitals and events near the road.</p></Empty>}
            {role === "city" && me?.cities.includes(roadwork.city) && ["in_review", "approved", "working"].includes(roadwork.status) ? <NoteForm roadwork={roadwork} /> : null}
          </div>
        ) : (
          <><Handoff roadwork={roadwork} /><ol className="-mx-2 mt-5 grid gap-1">{[...roadwork.history].reverse().map((h, i) => <li key={i}><ListRow wrap icon={eventIcon(h.what)} title={h.what} line={h.by} end={<span className="text-sm text-muted tabular-nums">{showDate(h.at)}</span>} /></li>)}</ol></>
        )}
      </div>
    </Sheet>
  );
}
