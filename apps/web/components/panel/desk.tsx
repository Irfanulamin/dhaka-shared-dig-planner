"use client";
import {
  Barricade, Buildings, ChatCircleText, CheckCircle, Clock, GitMerge, PaperPlaneTilt, PencilLine, Ruler, SealCheck, UserSwitch, XCircle, type Icon,
} from "@phosphor-icons/react";
import { PURPOSE_ICON, type Stat } from "@/components/marks";
import { durationDays } from "@/lib/core/dates";
import { isLate } from "@/lib/core/lifecycle";
import { count } from "@/lib/labels";
import { SAMPLE_TODAY, type Audit, type Roadwork, type Role } from "@/lib/sample/data";
import { CITIES } from "@/lib/places";
import { orgName, useBase, usePlaceRoadworks, useStore } from "@/lib/store";
import { eventsFor, isTask, turnOf, type Turn } from "@/lib/turn";
import { useUrlState } from "@/lib/use-url-state";
import { cn, showTaka, stampOf } from "@/lib/utils";
import { Empty, GoLink, List, ListRow, Section, Stamp, type Span } from "./parts";

export const statOf = (d: Roadwork): Stat => (isLate(d, SAMPLE_TODAY) ? "late" : d.status);
/** Where each side finds its roadworks. */
export const LIST: Record<Role, string> = { agency: "/agency/roadworks", city: "/city/queue", admin: "/admin/roadworks" };

export function useTasks() {
  const me = useStore((s) => s.me);
  const roadworks = usePlaceRoadworks();
  const base = useBase();
  return roadworks.flatMap((d) => { const turn = turnOf(d, base); return turn && isTask(d, turn, me, SAMPLE_TODAY) ? [{ d, turn }] : []; });
}
/** An agency goes to the shared weeks. Everything else opens beside the page it is on. */
export const taskLink = (d: Roadwork, turn: NonNullable<Turn>, role: Role) => (turn.merge && role === "agency" ? `/agency/merges/${turn.merge}` : `${LIST[role]}?roadwork=${d.id}`);

const EMPTY = { agency: "Nothing waits for you. The city office acts next.", city: "Every roadwork has a decision. New ones show here when an agency sends them." };
export function TurnCard({ role, span = 5 }: { role: "agency" | "city"; span?: Span }) {
  const { orgs, place } = useStore();
  const tasks = useTasks();
  const [, setUrl] = useUrlState();
  return (
    <Section span={span} title="Your turn" line="The others wait until you have done these." action={<GoLink href={LIST[role]} label={role === "agency" ? "Open my roadworks" : "Open the review queue"} />}>
      {tasks.length ? (
        <List className="scroll-thin max-h-[20.5rem] content-start overflow-y-auto">{tasks.map(({ d, turn }) => {
          const line = `${d.title}, ${d.road}${place === "all" ? `, ${CITIES[d.city].name}` : ""}${role === "agency" ? "" : `, ${orgName(orgs, d.org_id)}`}`;
          return <li key={d.id}>{turn.merge && role === "agency" ? <ListRow icon={PURPOSE_ICON[d.purpose]} title={turn.text} line={line} href={taskLink(d, turn, role)} /> : <ListRow icon={PURPOSE_ICON[d.purpose]} title={turn.text} line={line} onClick={() => setUrl({ roadwork: d.id }, true)} />}</li>;
        })}</List>
      ) : <Empty done><p>{EMPTY[role]}</p></Empty>}
    </Section>
  );
}

const EVENT: [RegExp, Icon][] = [
  [/reject|turned|cancel|stopped signing/i, XCircle], [/shared (roadwork|roadwork)/i, GitMerge], [/approved|closed/i, SealCheck], [/restored/i, CheckCircle], [/note|photo/i, ChatCircleText], [/delay/i, Clock],
  [/work started|started the work/i, Barricade], [/review/i, PaperPlaneTilt], [/draft/i, PencilLine], [/rule|the ai/i, Ruler], [/organisation|cities/i, Buildings],
];
export const eventIcon = (what: string) => EVENT.find(([word]) => word.test(what))?.[1] ?? UserSwitch;
export const when = (at: string) => { const { day, time } = stampOf(at); return `${day}, ${time}`; };

export function useEvents(role: Role): Audit[] {
  const { audit, agency, place } = useStore();
  const roadworks = usePlaceRoadworks();
  return role === "admin" ? audit : eventsFor(audit, roadworks, role, agency, place);
}
export function EventRow({ event: e }: { event: Audit }) {
  const known = usePlaceRoadworks().some((d) => d.id === e.roadwork_id);
  const [, setUrl] = useUrlState();
  return <ListRow icon={eventIcon(e.what)} title={e.what} line={`${e.entity}, ${e.who.replace(/^Sample /, "").replace(/^\w/, (c) => c.toUpperCase())}`} end={<Stamp at={e.at} className="shrink-0 text-right" />} onClick={known ? () => setUrl({ roadwork: e.roadwork_id! }, true) : undefined} />;
}
export function Activity({ role, span = 12, limit = 6 }: { role: Role; span?: Span; limit?: number }) {
  const events = useEvents(role).slice(0, limit);
  return (
    <Section span={span} title="What everyone did" line={role === "agency" ? "On your roadworks, newest first." : "Newest first."} action={role === "admin" ? <GoLink href="/admin/log" label="Open the change log" /> : undefined}>
      {events.length ? <List className={span === 12 ? "gap-x-6 lg:grid-cols-2" : undefined}>{events.map((e) => <li key={e.id}><EventRow event={e} /></li>)}</List> : <Empty><p>Nothing has happened on these roadworks yet.</p></Empty>}
    </Section>
  );
}

/** The one number that this planner is for. */
const TICKS = 48;
/** What one shared cut saves: the share as a number, and the same share as a row of ticks. */
export function SaveCard({ title, line, saved, before, money, action, span = 4 }: { title: string; line: string; saved: number; before: number; money: number; action?: React.ReactNode; span?: Span }) {
  const share = before ? Math.round((saved / before) * 100) : 0;
  return (
    <Section dark span={span} title={title} line={line} action={action}>
      {/* On a wide card everything stands in one low row. On a narrow one the parts stand below each other. */}
      <div className="@container"><div className="grid gap-x-10 gap-y-4 tabular-nums @3xl:grid-cols-[auto_minmax(0,1fr)_auto] @3xl:items-center">
        <p className="flex items-end gap-2.5"><span className="text-[2.75rem] leading-[0.9] font-medium tracking-[-0.035em]">{share}%</span><span className="text-sm leading-[1.125rem] text-sage">fewer<br />closed days</span></p>
        <div>
          <div role="meter" aria-label="Closed days saved" aria-valuemin={0} aria-valuemax={before} aria-valuenow={saved} className="flex h-7 gap-[3px]">{Array.from({ length: TICKS }, (_, i) => <span key={i} className={cn("pop-in min-w-0 flex-1 rounded-[2px]", i < Math.round((saved / (before || 1)) * TICKS) ? "bg-brand" : "bg-on-primary/16")} style={{ "--i": i / 2 } as React.CSSProperties} />)}</div>
          <p className="mt-2 flex justify-between gap-4 text-sm"><span className="font-medium">{count(saved, "day")} saved</span><span className="text-sage">{before - saved} of {before} still closed</span></p>
        </div>
        <p className="text-sm text-sage @3xl:border-l @3xl:border-on-primary/16 @3xl:pl-8"><span className="block text-xl leading-7 font-medium text-on-primary">{showTaka(money)}</span>less road repair</p>
      </div></div>
    </Section>
  );
}
/** Adds up the weeks that were chosen, or suggested, for every shared roadwork among these. */
export function useSavings(roadworks: Roadwork[]) {
  const merges = useStore((s) => s.merges);
  const options = merges.filter((m) => m.status !== "declined" && roadworks.some((d) => d.id === m.roadwork_ids[0])).flatMap((m) => m.options.find((o) => o.id === m.chosen) ?? []);
  const saved = options.reduce((n, o) => n + o.days_saved, 0);
  return { n: options.length, saved, money: options.reduce((n, o) => n + o.money_saved, 0), before: saved + options.reduce((n, o) => n + durationDays(o.start_date, o.end_date), 0) };
}
export function SavingsCard({ roadworks, span = 4 }: { roadworks: Roadwork[]; span?: Span }) {
  const s = useSavings(roadworks);
  return s.n ? <SaveCard span={span} title="Shared roadworks could save" line={`Estimated, from ${count(s.n, "shared roadwork")}. The repair price is a placeholder.`} {...s} />
    : <Section span={span} dark title="Shared roadworks could save"><p className="m-auto max-w-56 py-8 text-center text-balance text-sage">When two agencies plan the same road, the days they save show here.</p></Section>;
}
