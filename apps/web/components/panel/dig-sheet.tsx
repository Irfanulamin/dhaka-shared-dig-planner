"use client";
import { ArrowRight, Check, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DigMap } from "@/components/map/dig-map";
import { NOTE_ICON, StatusMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, SelectField, TextArea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { Tip } from "@/components/ui/tooltip";
import { addDays, durationDays } from "@/lib/core/dates";
import { isLate } from "@/lib/core/lifecycle";
import type { Status } from "@/lib/core/types";
import { count, NOTE_LABEL, PURPOSE_LABEL } from "@/lib/labels";
import { NOTE_TYPES, SAMPLE_TODAY, type Dig, type NoteType, type Role } from "@/lib/sample/data";
import { CITIES } from "@/lib/places";
import { act, labelOf, orgName, toneOf, useStore, type Pair } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn, showDate, showMonth } from "@/lib/utils";
import { RiskPanel } from "@/components/ai/risk";
import { Handoff } from "./handoff";
import { Rows } from "./parts";

const PATH: { status: Status; name: string }[] = [{ status: "draft", name: "Draft" }, { status: "in_review", name: "In review" }, { status: "approved", name: "Approved" }, { status: "digging", name: "Digging" }, { status: "restored", name: "Restored" }, { status: "closed", name: "Closed" }];
export const WHY: Record<string, string> = {
  repaired: "This road was repaired less than the allowed gap ago. Cutting it again would undo that work.", latest: "The end date is later than the agency's own limit.", no_dig: "The dates fall into a period when digging is not allowed.",
  high: "Another agency plans to open the same stretch. One shared dig would do.", low: "Another dig only crosses this one, so both can go ahead.", clear: "Nothing clashes and nothing is missing.",
};

function StatusPath({ status }: { status: Status }) {
  const at = PATH.findIndex((p) => p.status === status);
  if (at < 0) return <StatusMark status={status} />;
  return (
    <ol className="grid grid-cols-6 gap-1">
      {PATH.map((p, i) => (
        <li key={p.status} aria-current={i === at ? "step" : undefined} className="min-w-0">
          <span className="block h-1.5 overflow-hidden rounded-full bg-line"><span className={cn("block h-full origin-left rounded-full bg-primary transition-[scale] duration-500 ease-out", i <= at ? "scale-x-100" : "scale-x-0")} /></span>
          <span className={cn("mt-1 block truncate text-xs", i === at ? "text-foreground" : "text-muted max-sm:invisible")}>{p.name}</span>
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
    <div className="flex gap-3 text-sm">
      <WarningCircle size={20} weight="fill" className={cn("mt-0.5 shrink-0", pair.severity === "high" ? "text-late" : "text-amber")} />
      <div className="min-w-0">
        <p className="font-medium">{past ? "This road was repaired recently" : hide ? "Another agency plans work here" : `${orgName(orgs, other.org_id)}: ${other.title}`}</p>
        <p className="text-muted tabular-nums">{hide && !past ? showMonth(other.start_date) : `${showDate(other.start_date)} – ${showDate(other.end_date)}`}, {pair.shared_length_m} m shared, {pair.severity === "high" ? "high" : "low"} clash</p>
      </div>
    </div>
  );
}

function DelayForm({ dig, onDone }: { dig: Dig; onDone: () => void }) {
  const [end, setEnd] = useState(addDays(dig.end_date < SAMPLE_TODAY ? SAMPLE_TODAY : dig.end_date, 7));
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const wrongEnd = !end || end <= dig.end_date;
  return (
    <form className="grid gap-1" onSubmit={async (e) => {
      e.preventDefault();
      setTried(true);
      if (wrongEnd || reason.trim().length < 5) return;
      const result = await act.delay(dig.id, end, reason.trim());
      if (!result) return;
      const { others } = result;
      const back = others.filter((m) => m.back_to_review);
      toast.info("Delay reported", others.length ? `${others.map((m) => m.title).join(", ").replace(/^./, (c) => c.toUpperCase())} moved too.${back.length ? ` ${count(back.length, "dig")} went back to review.` : ""}` : "No other dig had to move.");
      onDone();
    }}>
      <Field type="date" label="New end date" placeholder="Choose a date" value={end} min={addDays(dig.end_date, 1)} onChange={(e) => setEnd(e.target.value)} error={tried && wrongEnd ? `Choose a day after ${showDate(dig.end_date)}` : undefined} hint="Later digs on this stretch move with it" />
      <TextArea label="Why is it late?" placeholder="For example: an old pipe was found under the footpath" value={reason} onChange={(e) => setReason(e.target.value)} error={tried && reason.trim().length < 5 ? "Say in a few words what happened" : undefined} />
      <div className="flex gap-2"><Button type="submit" kind="primary">Report the delay</Button><Button kind="ghost" onClick={onDone}>Keep the date</Button></div>
    </form>
  );
}

function NoteForm({ dig }: { dig: Dig }) {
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
      if (!(await act.addNote({ dig_id: dig.id, type: type as NoteType, note: note.trim(), ...(from ? { avoid_from: from, avoid_to: to } : {}) }))) return;
      toast.success("Note added", "The agency sees it, and a shared dig keeps clear of these dates.");
      setType(""); setNote(""); setFrom(""); setTo(""); setTried(false);
    }}>
      <SelectField label="What is it about?" placeholder="Choose one" value={type} onChange={setType} choices={NOTE_TYPES.map((n) => ({ value: n, label: NOTE_LABEL[n], icon: NOTE_ICON[n] }))} error={tried && !type ? "Choose what the note is about" : undefined} />
      <TextArea label="What should the crew know?" placeholder="For example: the clinic's ramp must stay free" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} error={tried && note.trim().length < 10 ? "Write at least a short sentence" : undefined} />
      <div className="grid gap-x-3 sm:grid-cols-2">
        <Field type="date" label="Avoid from (optional)" placeholder="Choose a date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Field type="date" label="Avoid until (optional)" placeholder="Choose a date" value={to} onChange={(e) => setTo(e.target.value)} error={tried && badDates ? "Fill both dates, the last one after the first" : undefined} />
      </div>
      <Button type="submit" kind="primary" className="w-fit">Add this note</Button>
    </form>
  );
}

export function DigSheet({ id, role, onClose }: { id: string | null; role: Role; onClose: () => void }) {
  const digs = useStore((s) => s.digs);
  // The last dig stays while the sheet slides out, so it never goes empty.
  const [last, setLast] = useState<string | null>(id);
  if (id && id !== last) setLast(id);
  const dig = digs.find((d) => d.id === (id ?? last));
  if (!dig) return null;
  return <Open key={dig.id} dig={dig} role={role} open={Boolean(id)} onClose={onClose} />;
}

function Open({ dig, role, open, onClose }: { dig: Dig; role: Role; open: boolean; onClose: () => void }) {
  const { pairs, rules, notes: allNotes, orgs, merges, me } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState("dig");
  const [form, setForm] = useState<"delay" | "reject" | "again" | null>(null);
  const [reason, setReason] = useState("");
  const mine = pairs.filter((p) => p.a.id === dig.id || p.b.id === dig.id);
  const notes = allNotes.filter((n) => n.dig_id === dig.id);
  const merge = merges.find((m) => m.dig_ids.includes(dig.id) && m.status !== "declined");
  const advice = labelOf(dig, pairs, rules);
  const line = useMemo(() => [{ id: dig.id, line: dig.line, tone: toneOf(dig) }], [dig]);
  const fit = useMemo(() => [dig.line], [dig.line]);
  const go = (to: Status) => () => act.move(dig.id, to, "", true);
  const ask = async (other: string) => {
    const m = await act.suggestMerge(dig.id, other);
    if (!m) return;
    if (role === "agency") router.push(`/agency/merges/${m.id}`); else toast.success("Shared dig suggested", "Both agencies can now answer.");
  };

  const footer = role === "admin" ? <p className="text-sm text-muted">The agency and the city office act on this dig. You can only look.</p> : (
    <div className="flex flex-wrap items-center gap-2">
      {role === "agency" ? (
        <>
          {dig.status === "draft" ? <ConfirmButton label="Send for review" done="Sent" onConfirm={go("in_review")} /> : null}
          {dig.status === "approved" ? <ConfirmButton label="Digging has started" done="Started" onConfirm={go("digging")} /> : null}
          {dig.status === "digging" ? <ConfirmButton label="The road is restored" done="Restored" onConfirm={go("restored")} /> : null}
          {dig.status === "approved" || dig.status === "digging" ? <Tip text="Move the end date and every dig that depends on it"><Button onClick={() => { setTab("dig"); setForm("delay"); }}>Report a delay</Button></Tip> : null}
          {["draft", "in_review", "approved"].includes(dig.status) ? <ConfirmButton tone="danger" label="Cancel this dig" done="Cancelled" className="ml-auto" onConfirm={go("cancelled")} /> : null}
          {["restored", "closed", "rejected", "cancelled"].includes(dig.status) ? <p className="text-sm text-muted">Nothing left to do here.</p> : null}
        </>
      ) : !me?.cities.includes(dig.city) && ["in_review", "restored"].includes(dig.status) ? (
        <p className="text-sm text-pretty">Only {CITIES[dig.city].office} can decide about this road.</p>
      ) : merge?.status === "accepted" ? (
        <><p className="mr-auto text-sm">Both agencies said yes.</p><ConfirmButton label="Approve the shared dig" done="Approved" onConfirm={() => act.approveMerge(merge.id)} /></>
      ) : dig.status === "in_review" ? (
        <><ConfirmButton label="Approve this dig" done="Approved" onConfirm={go("approved")} /><Button className="text-late" onClick={() => { setTab("dig"); setForm("reject"); }}>Reject with a reason</Button></>
      ) : dig.status === "restored" ? <><ConfirmButton label="Close, the repair is good" done="Closed" onConfirm={go("closed")} /><Tip text="The crew has to repair the road again"><Button className="text-late" onClick={() => { setTab("dig"); setForm("again"); }}>The repair is bad</Button></Tip></>
        : <p className="text-sm text-muted">No decision is waiting.</p>}
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title={dig.title} description={`${dig.road}, ${CITIES[dig.city].name}, ${orgName(orgs, dig.org_id)}`} closeLabel="Close the details" footer={footer}>
      <Handoff dig={dig} />
      <div className="mt-4"><StatusPath status={dig.status} /></div>
      <div className="mt-4"><Segmented label="Parts of this dig" value={tab} onChange={setTab} choices={[{ value: "dig", label: "Dig" }, ...(role === "city" && me?.cities.includes(dig.city) ? [{ value: "risk", label: "Risks" }] : []), { value: "clashes", label: `Clashes ${mine.length}` }, { value: "notes", label: `Notes ${notes.length}` }, { value: "history", label: "History" }]} /></div>
      <div key={tab} className="mt-4 min-h-[26rem] animate-[fade-in_0.5s_var(--ease-out)]">
        {tab === "dig" ? (
          <div className="grid gap-5 md:grid-cols-2">
            <DigMap digs={line} fit={fit} className="h-56 rounded-lg border md:h-full md:min-h-72" />
            <div>
              {form === "delay" ? <DelayForm dig={dig} onDone={() => setForm(null)} /> : form === "again" ? (
                <form className="grid gap-1" onSubmit={async (e) => { e.preventDefault(); if (reason.trim().length < 5 || !(await act.move(dig.id, "digging", reason.trim()))) return; setForm(null); setReason(""); toast.info("Sent back to the crew", "The agency sees what is wrong."); }}>
                  <TextArea label="What is wrong with the repair?" placeholder="For example: the patch has sunk beside the bus stop" value={reason} onChange={(e) => setReason(e.target.value)} hint="The agency reads this. Write at least a few words." />
                  <div className="flex gap-2"><Button type="submit" className="text-late">Send it back</Button><Button kind="ghost" onClick={() => setForm(null)}>Keep it as it is</Button></div>
                </form>
              ) : form === "reject" ? (
                <form className="grid gap-1" onSubmit={async (e) => { e.preventDefault(); if (reason.trim().length < 5 || !(await act.move(dig.id, "rejected", reason.trim()))) return; setForm(null); toast.info("Dig rejected", "The agency sees your reason."); }}>
                  <TextArea label="Why is it rejected?" placeholder="For example: the road was repaired in December" value={reason} onChange={(e) => setReason(e.target.value)} hint="The agency reads this. Write at least a few words." />
                  <div className="flex gap-2"><Button type="submit" className="text-late">Reject this dig</Button><Button kind="ghost" onClick={() => setForm(null)}>Keep it in review</Button></div>
                </form>
              ) : (
                <>
                  {role === "city" && dig.status === "in_review" && merge?.status !== "accepted" ? (
                    <div className="mb-3 rounded-md bg-soft p-3 text-sm">
                      <p className="font-semibold">{{ ready: "Ready to approve", merge: "Should be one shared dig", fix: "Needs fixing first" }[advice.label]}</p>
                      <p className="mt-0.5 text-pretty">{WHY[advice.why]}</p>
                      <Button size="sm" className="mt-3" onClick={() => setTab("risk")}>What could go wrong?</Button>
                    </div>
                  ) : null}
                  <Rows items={[
                    { name: "Purpose", value: PURPOSE_LABEL[dig.purpose] },
                    { name: "Dates", value: `${showDate(dig.start_date)} – ${showDate(dig.end_date)}` },
                    { name: "Working time", value: count(durationDays(dig.start_date, dig.end_date), "day") },
                    { name: "Can move between", value: `${showDate(dig.earliest_start)} and ${showDate(dig.latest_end)}` },
                    { name: "Depth and width", value: `${dig.depth_m} m deep, ${dig.width_m} m wide` },
                    { name: "Lanes closed", value: `${dig.lanes_closed} of ${dig.total_lanes}` },
                    ...(dig.reason ? [{ name: "Rejected because", value: dig.reason }] : []),
                  ]} />
                  {isLate(dig, SAMPLE_TODAY) ? <p className="mt-2 flex items-center gap-2 text-sm"><WarningCircle size={18} weight="fill" className="text-late" />Past its end date and not restored</p> : null}
                </>
              )}
            </div>
          </div>
        ) : tab === "risk" ? <RiskPanel dig={dig} /> : tab === "clashes" ? (
          mine.length ? (
            <ul className="divide-y">{mine.map((p) => {
              const other = p.a.id === dig.id ? p.b : p.a;
              return (
                <li key={p.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <ClashRow pair={p} mine={dig.id} />
                  {p.kind === "plans" && p.severity === "high" && role !== "admin" ? <Button size="sm" onClick={() => void ask(other.id)}>{role === "agency" ? "See the shared dig" : "Ask both to share"}<ArrowRight size={14} /></Button> : null}
                </li>
              );
            })}</ul>
          ) : <p className="flex items-center gap-2 text-sm"><Check size={18} className="text-finished" />No clash with any other dig.</p>
        ) : tab === "notes" ? (
          <div className="grid gap-4">
            {notes.length ? <ul className="divide-y">{notes.map((n) => { const Mark = NOTE_ICON[n.type]; return <li key={n.id} className="flex gap-3 py-3 text-sm"><Mark size={20} className="shrink-0" /><div><p className="font-medium">{NOTE_LABEL[n.type]}</p><p className="text-pretty">{n.note}</p>{n.avoid_from && n.avoid_to ? <p className="text-muted tabular-nums">Avoid {showDate(n.avoid_from)} – {showDate(n.avoid_to)}</p> : null}</div></li>; })}</ul> : <p className="text-sm text-muted">No note yet. City officers add schools, hospitals and events near the road.</p>}
            {role === "city" && me?.cities.includes(dig.city) && ["in_review", "approved", "digging"].includes(dig.status) ? <NoteForm dig={dig} /> : null}
          </div>
        ) : (
          <ol className="divide-y text-sm">{[...dig.history].reverse().map((h, i) => <li key={i} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-2.5"><span className="text-muted tabular-nums">{showDate(h.at)}</span><span><span className="block font-medium">{h.what}</span><span className="text-muted">{h.by}</span></span></li>)}</ol>
        )}
      </div>
      {role === "agency" && merge?.status === "proposed" && tab === "dig" ? <p className="mt-4 text-sm">A shared dig is waiting for your answer. <Link className="font-medium underline underline-offset-4" href={`/agency/merges/${merge.id}`}>Open it</Link></p> : null}
    </Sheet>
  );
}
