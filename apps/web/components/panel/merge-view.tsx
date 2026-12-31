"use client";
import { ArrowLeft, CheckCircle, Circle, Clock, XCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { RoadworkMap } from "@/components/map/roadwork-map";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { daysBetween, durationDays } from "@/lib/core/dates";
import type { MergeOption } from "@/lib/core/merge";
import { count, PURPOSE_LABEL } from "@/lib/labels";
import type { AiAnswer } from "@/components/ai/sources";
import { act, api, orgName, toneOf, useStore } from "@/lib/store";
import { CITIES } from "@/lib/places";
import { cn, showDate } from "@/lib/utils";
import { SaveCard } from "./desk";
import { Grid, Note, PageTitle, Rows, Section, Tag } from "./parts";

const ANSWER = { pending: { name: "Has not answered", icon: Clock }, accepted: { name: "Said yes", icon: CheckCircle }, declined: { name: "Said no", icon: XCircle } };
const blocked = (code: string) => {
  const [kind, value = ""] = code.split(":");
  if (!value) return kind === "latest_end" ? "The other roadwork must be finished earlier." : "The other roadwork cannot start that early.";
  return kind === "no_work" ? `“${value}” is a time when roadworks are not allowed.` : kind === "latest_end" ? `One roadwork must be finished by ${showDate(value)}.` : `One roadwork cannot start before ${showDate(value)}.`;
};

/** One bar per crew inside the shared weeks, deepest line first. */
function Weeks({ option, name }: { option: MergeOption; name: (roadwork: string) => string }) {
  const total = durationDays(option.start_date, option.end_date);
  return (
    <div className="grid gap-1.5">
      {option.slots.map((s) => (
        <div key={s.roadwork_id} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3 text-[0.8125rem] sm:grid-cols-[10rem_minmax(0,1fr)]">
          <span className="truncate">{name(s.roadwork_id)}</span>
          <span className="relative h-7 rounded-lg bg-soft"><span className={cn("absolute inset-y-1 rounded-md transition-[left,width]", s.work_order === 1 ? "bg-brand" : "bg-sage", "duration-500 ease-out")} style={{ left: `${(daysBetween(option.start_date, s.new_start) / total) * 100}%`, width: `${(durationDays(s.new_start, s.new_end) / total) * 100}%` }} /></span>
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
  if (typeof state === "string") return <div className="mt-3 flex min-h-11 flex-wrap items-center gap-3"><Button disabled={state === "busy"} onClick={async () => { setState("busy"); setProblem(""); try { setState(await api(`/merges/${merge}/advice`, "POST", {})); } catch (e) { setProblem((e as Error).message); setState("idle"); } }}>{state === "busy" ? "Comparing the weeks" : "Which weeks are better?"}</Button>{problem ? <p role="alert" className="text-sm">{problem}</p> : null}</div>;
  return <div className="mt-3 min-h-11 animate-[fade-in_0.5s_var(--ease-out)] rounded-2xl bg-mint p-4 text-sm text-pretty"><p><span className="font-semibold">Weeks {state.answer.option}. </span>{state.answer.reason} {state.answer.trade_off}</p><p className="mt-1.5 text-xs text-muted">{state.used_fallback ? "Worked out by the fixed rules." : `Written by ${state.model}. It can be wrong, and you decide.`}</p></div>;
}

export function MergeView({ id }: { id: string }) {
  const { merges, roadworks, orgs, agency } = useStore();
  const merge = merges.find((m) => m.id === id);
  const members = merge?.roadwork_ids.map((d) => roadworks.find((x) => x.id === d)) ?? [];
  const mine = members.find((d) => d?.org_id === agency);
  const both = merge?.status === "accepted" || merge?.status === "approved";
  const line = useMemo(() => (mine ? [{ id: mine.id, line: mine.line, tone: toneOf(mine) }] : []), [mine]);
  const fit = useMemo(() => (mine ? [mine.line] : undefined), [mine]);

  if (!merge || !mine) {
    return <div className="grid min-h-[50svh] content-center justify-items-start gap-3"><h1 className="text-3xl font-semibold">This shared roadwork is not yours</h1><p className="text-muted">Choose another city or agency in the menu, or go back to your clashes.</p><Button asChild><Link href="/agency/clashes"><ArrowLeft size={16} />Back to clashes</Link></Button></div>;
  }
  const option = merge.options.find((o) => o.id === merge.chosen);
  const name = (roadworkId: string) => { const d = roadworks.find((x) => x.id === roadworkId); return !d ? "Another agency" : roadworkId === mine.id ? `You, ${PURPOSE_LABEL[d.purpose].toLowerCase()}` : both ? `${orgName(orgs, d.org_id)}, ${PURPOSE_LABEL[d.purpose].toLowerCase()}` : "Another agency"; };
  const mySlot = option?.slots.find((s) => s.roadwork_id === mine.id);
  const answer = merge.responses[mine.id]!;

  return (
    <>
      <PageTitle title={`One shared roadwork on ${mine.road}, ${CITIES[mine.city].name}`} line={`Your roadwork “${mine.title}” and another plan share ${merge.shared_length_m} m of this road.`} action={<Button asChild><Link href="/agency/clashes"><ArrowLeft size={16} />Back to clashes</Link></Button>} />
      {option && mySlot ? (
        <Grid>
          <Section span={7} className="self-start" title="Choose the weeks" line="The deepest line goes first, and the road surface comes last.">
            <div role="radiogroup" aria-label="Possible weeks" className="grid gap-2.5">
              {merge.options.map((o, i) => {
                const on = o.id === merge.chosen;
                return (
                  <label key={o.id} className={cn("grid gap-3 rounded-[1.125rem] border-2 p-4 transition-colors duration-150", on ? "border-primary bg-mint" : "border-line hover:border-line-strong", merge.status === "proposed" ? "cursor-pointer" : "pointer-events-none")}>
                    <input type="radio" name="weeks" className="peer sr-only" checked={on} disabled={merge.status !== "proposed"} onChange={() => void act.choose(merge.id, o.id)} />
                    <span className="flex items-start justify-between gap-3 rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4">
                      <span><span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base font-semibold tabular-nums">{showDate(o.start_date)} – {showDate(o.end_date)}{i === 0 ? <Tag>Best score</Tag> : null}</span><span className="mt-0.5 block text-sm text-muted">{count(o.days_saved, "closed day")} fewer, {o.note_conflicts ? `${count(o.note_conflicts, "note")} about the road not met` : "all notes about the road met"}</span></span>
                      <span className="relative size-6 shrink-0"><Circle size={24} className={cn("absolute text-line-strong transition-opacity", on && "opacity-0")} /><CheckCircle size={24} weight="fill" className={cn("absolute transition-[opacity,scale] duration-300 ease-out", on ? "scale-100 opacity-100" : "scale-50 opacity-0")} /></span>
                    </span>
                    <Weeks option={o} name={name} />
                  </label>
                );
              })}
            </div>
            {merge.status === "proposed" && merge.options.length > 1 ? <Advice merge={merge.id} /> : null}
          </Section>
          <div className="grid content-start gap-3 md:gap-4 lg:col-span-5">
            <SaveCard title="One cut instead of two" line="Estimated. The repair price is a placeholder." saved={option.days_saved} before={option.days_saved + durationDays(option.start_date, option.end_date)} money={option.money_saved} />
            <Section title="What it means for you">
              <Rows items={[
                { name: "Your new dates", value: `${showDate(mySlot.new_start)} – ${showDate(mySlot.new_end)}` },
                { name: "You move by", value: count(mySlot.days_moved, "day") },
              ]} />
              <ul className="divide-y border-t">{merge.roadwork_ids.map((d) => { const a = ANSWER[merge.responses[d]!]; return <li key={d} className="flex min-h-13 items-center justify-between gap-3"><span className="truncate font-medium">{name(d)}</span><Tag tone={merge.responses[d] === "accepted" ? "tint" : "page"}><a.icon size={16} />{a.name}</Tag></li>; })}</ul>
              <div className="mt-2 flex min-h-13 flex-wrap items-center gap-2">
                {merge.status === "approved" ? <Note icon={CheckCircle} tone="good">The city approved it. The new dates are set.</Note>
                  : merge.status === "accepted" ? <Note icon={CheckCircle} tone="good">You both said yes. The city officer decides next.</Note>
                  : merge.status === "declined" ? <Note icon={XCircle}>This shared roadwork was declined. Your own plan stays as it is.</Note>
                  : answer === "accepted" ? <Note icon={Clock}>You said yes. We wait for the other agency.</Note>
                  : <><ConfirmButton key={merge.chosen} label="Say yes to these weeks" done="You said yes" onConfirm={() => act.respond(merge.id, "accepted", true)} /><Button onClick={() => void act.respond(merge.id, "declined")}>Keep my own roadwork</Button></>}
              </div>
            </Section>
            <Section className="p-2! md:p-2!"><RoadworkMap roadworks={line} fit={fit} className="h-64 rounded-[1.125rem]" /></Section>
          </div>
        </Grid>
      ) : (
        <Section title="No week works for both"><ul className="list-disc space-y-1 pl-5">{merge.blocked_by.map((b) => <li key={b}>{blocked(b)}</li>)}</ul></Section>
      )}
    </>
  );
}
