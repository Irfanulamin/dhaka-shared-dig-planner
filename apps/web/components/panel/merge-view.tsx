"use client";
import { ArrowLeft, CheckCircle, Circle, Clock, XCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DigMap } from "@/components/map/dig-map";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { daysBetween, durationDays } from "@/lib/core/dates";
import type { MergeOption } from "@/lib/core/merge";
import { count, PURPOSE_LABEL } from "@/lib/labels";
import type { AiAnswer } from "@/components/ai/sources";
import { act, api, orgName, toneOf, useStore } from "@/lib/store";
import { CITIES } from "@/lib/places";
import { cn, showDate, showTaka } from "@/lib/utils";
import { PageTitle, Rows, Section } from "./parts";

const ANSWER = { pending: { name: "Has not answered", icon: Clock }, accepted: { name: "Said yes", icon: CheckCircle }, declined: { name: "Said no", icon: XCircle } };
const blocked = (code: string) => {
  const [kind, value = ""] = code.split(":");
  if (!value) return kind === "latest_end" ? "The other dig must be finished earlier." : "The other dig cannot start that early.";
  return kind === "no_dig" ? `“${value}” is a time when digging is not allowed.` : kind === "latest_end" ? `One dig must be finished by ${showDate(value)}.` : `One dig cannot start before ${showDate(value)}.`;
};

/** One bar per crew inside the shared weeks, deepest line first. */
function Weeks({ option, name }: { option: MergeOption; name: (dig: string) => string }) {
  const total = durationDays(option.start_date, option.end_date);
  return (
    <div className="grid gap-1.5">
      {option.slots.map((s) => (
        <div key={s.dig_id} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3 text-[0.8125rem]">
          <span className="truncate">{name(s.dig_id)}</span>
          <span className="relative h-3 rounded-full bg-line"><span className="absolute inset-y-0 rounded-full bg-foreground transition-[left,width] duration-500 ease-out" style={{ left: `${(daysBetween(option.start_date, s.new_start) / total) * 100}%`, width: `${(durationDays(s.new_start, s.new_end) / total) * 100}%` }} /></span>
        </div>
      ))}
    </div>
  );
}

type Week = { option: string; reason: string; trade_off: string };
/** The AI compares the weeks. The planner chooses. */
function Advice({ merge }: { merge: string }) {
  const [state, setState] = useState<"idle" | "busy" | AiAnswer<Week>>("idle");
  const [problem, setProblem] = useState("");
  if (typeof state === "string") return <div className="flex min-h-16 flex-wrap items-center gap-3 border-t bg-soft p-3"><Button disabled={state === "busy"} onClick={async () => { setState("busy"); setProblem(""); try { setState(await api(`/merges/${merge}/advice`, "POST", {})); } catch (e) { setProblem((e as Error).message); setState("idle"); } }}>{state === "busy" ? "Comparing the weeks" : "Which weeks are better?"}</Button>{problem ? <p role="alert" className="text-sm">{problem}</p> : null}</div>;
  return <div className="min-h-16 animate-[fade-in_0.5s_var(--ease-out)] border-t bg-soft p-4 text-sm text-pretty"><p><span className="font-semibold">Weeks {state.answer.option}. </span>{state.answer.reason} {state.answer.trade_off}</p><p className="mt-1.5 text-xs text-muted">{state.used_fallback ? "Worked out by the fixed rules." : `Written by ${state.model}. It can be wrong, and you decide.`}</p></div>;
}

export function MergeView({ id }: { id: string }) {
  const { merges, digs, orgs, agency } = useStore();
  const merge = merges.find((m) => m.id === id);
  const members = merge?.dig_ids.map((d) => digs.find((x) => x.id === d)) ?? [];
  const mine = members.find((d) => d?.org_id === agency);
  const both = merge?.status === "accepted" || merge?.status === "approved";
  const line = useMemo(() => (mine ? [{ id: mine.id, line: mine.line, tone: toneOf(mine) }] : []), [mine]);
  const fit = useMemo(() => (mine ? [mine.line] : undefined), [mine]);

  if (!merge || !mine) {
    return <div className="grid min-h-[50svh] content-center justify-items-start gap-3"><h1 className="text-2xl font-semibold">This shared dig is not yours</h1><p className="text-muted">Choose another city or agency in the menu, or go back to your clashes.</p><Button asChild><Link href="/agency/clashes"><ArrowLeft size={16} />Back to clashes</Link></Button></div>;
  }
  const option = merge.options.find((o) => o.id === merge.chosen);
  const name = (digId: string) => { const d = digs.find((x) => x.id === digId); return !d ? "Another agency" : digId === mine.id ? `You, ${PURPOSE_LABEL[d.purpose].toLowerCase()}` : both ? `${orgName(orgs, d.org_id)}, ${PURPOSE_LABEL[d.purpose].toLowerCase()}` : "Another agency"; };
  const mySlot = option?.slots.find((s) => s.dig_id === mine.id);
  const answer = merge.responses[mine.id]!;

  return (
    <>
      <PageTitle title={`One shared dig on ${mine.road}, ${CITIES[mine.city].name}`} line={`Your dig “${mine.title}” and another plan share ${merge.shared_length_m} m of this road.`} action={<Button asChild><Link href="/agency/clashes"><ArrowLeft size={16} />Back to clashes</Link></Button>} />
      {option && mySlot ? (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Section title="Choose the weeks" line="The deepest line goes first, and the road surface comes last.">
            <div role="radiogroup" aria-label="Possible weeks" className="grid gap-3 p-4">
              {merge.options.map((o, i) => {
                const on = o.id === merge.chosen;
                return (
                  <label key={o.id} className={cn("grid gap-3 rounded-lg border-2 p-4 transition-colors duration-150", on ? "border-primary" : "border-line hover:border-line-strong", merge.status === "proposed" ? "cursor-pointer" : "pointer-events-none")}>
                    <input type="radio" name="weeks" className="peer sr-only" checked={on} disabled={merge.status !== "proposed"} onChange={() => void act.choose(merge.id, o.id)} />
                    <span className="flex items-start justify-between gap-3 rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4">
                      <span><span className="block font-semibold tabular-nums">{o.id}. {showDate(o.start_date)} – {showDate(o.end_date)}</span><span className="text-sm text-muted">{i === 0 ? "Best score. " : ""}{count(o.days_saved, "closed day")} fewer, {o.note_conflicts ? `${count(o.note_conflicts, "note")} about the road not met` : "all notes about the road met"}</span></span>
                      <span className="relative size-6 shrink-0"><Circle size={24} className={cn("absolute text-line-strong transition-opacity", on && "opacity-0")} /><CheckCircle size={24} weight="fill" className={cn("absolute transition-[opacity,scale] duration-300 ease-out", on ? "scale-100 opacity-100" : "scale-50 opacity-0")} /></span>
                    </span>
                    <Weeks option={o} name={name} />
                  </label>
                );
              })}
            </div>
            {merge.status === "proposed" && merge.options.length > 1 ? <Advice merge={merge.id} /> : null}
          </Section>
          <div className="grid gap-6">
            <Section title="What it means for you">
              <div className="px-4 py-1"><Rows items={[
                { name: "Your new dates", value: `${showDate(mySlot.new_start)} – ${showDate(mySlot.new_end)}` },
                { name: "You move by", value: count(mySlot.days_moved, "day") },
                { name: "Road closed", value: `${count(option.days_saved, "day")} less, estimated` },
                { name: "Repairs saved", value: `${showTaka(option.money_saved)}, estimated` },
              ]} /></div>
              <ul className="divide-y border-t text-sm">{merge.dig_ids.map((d) => { const a = ANSWER[merge.responses[d]!]; return <li key={d} className="flex items-center justify-between gap-3 px-4 py-2.5"><span className="truncate font-medium">{name(d)}</span><span className="inline-flex shrink-0 items-center gap-1.5"><a.icon size={16} />{a.name}</span></li>; })}</ul>
              <div className="flex min-h-16 flex-wrap items-center gap-2 border-t bg-soft p-3">
                {merge.status === "approved" ? <p className="text-sm font-medium">The city approved it. The new dates are set.</p>
                  : merge.status === "accepted" ? <p className="text-sm font-medium">You both said yes. The city officer decides next.</p>
                  : merge.status === "declined" ? <p className="text-sm font-medium">This shared dig was declined. Your own plan stays as it is.</p>
                  : answer === "accepted" ? <p className="text-sm font-medium">You said yes. We wait for the other agency.</p>
                  : <><ConfirmButton key={merge.chosen} label="Say yes to these weeks" done="You said yes" onConfirm={() => act.respond(merge.id, "accepted", true)} /><Button onClick={() => void act.respond(merge.id, "declined")}>Keep my own dig</Button></>}
              </div>
            </Section>
            <DigMap digs={line} fit={fit} className="h-64 rounded-lg border" />
          </div>
        </div>
      ) : (
        <Section title="No week works for both"><ul className="list-disc space-y-1 p-4 pl-9 text-sm">{merge.blocked_by.map((b) => <li key={b}>{blocked(b)}</li>)}</ul></Section>
      )}
    </>
  );
}
