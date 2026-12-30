"use client";
import { useMemo, useState } from "react";
import { DigMap } from "@/components/map/dig-map";
import { ToneMark } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { addDays, daysBetween } from "@/lib/core/dates";
import { STATUSES, type Status } from "@/lib/core/types";
import { count } from "@/lib/labels";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { isPublic, labelOf, toneOf, usePlaceDigs, useStore, type Label } from "@/lib/store";
import { viewOf } from "@/lib/places";
import { useUrlState } from "@/lib/use-url-state";
import { showDate } from "@/lib/utils";
import { DigSheet } from "./dig-sheet";
import { DigTable } from "./dig-table";
import { PageTitle } from "./parts";

const LABEL: Record<Label, string> = { ready: "Ready to approve", merge: "Should be shared", fix: "Needs fixing" };
const TODO: readonly Status[] = STATUSES.filter((s) => s !== "draft");

export function Queue() {
  const { rules, merges, pairs } = useStore();
  const digs = usePlaceDigs();
  const rows = useMemo(() => digs.filter((d) => d.status !== "draft").sort((a, b) => TODO.indexOf(a.status) - TODO.indexOf(b.status)), [digs]);
  const todo = (d: Dig) => d.status === "restored" ? "Check the repair" : d.status !== "in_review" ? "" : merges.some((m) => m.status === "accepted" && m.dig_ids.includes(d.id)) ? "Approve the shared dig" : LABEL[labelOf(d, pairs, rules).label];
  return (
    <>
      <PageTitle title="Review queue" line="Digs that wait for a decision come first." />
      <DigTable rows={rows} role="city" showOrg statuses={TODO} empty={<p>No agency has sent a dig yet.</p>}
        extra={{ key: "todo", title: "What to do", width: "12rem", from: "md", sort: todo, cell: (d) => todo(d) ? <span className="rounded-sm border border-line-strong px-2 py-0.5 text-[0.8125rem]">{todo(d)}</span> : <span className="text-muted">Nothing</span> }} />
    </>
  );
}

const FIRST = "2026-11-01";
const SPAN = 240;

/** Every dig in the country, for the super admin. Deciding stays with the agencies and the city offices. */
export function AllDigs() {
  const rows = usePlaceDigs();
  return (
    <>
      <PageTitle title="All digs" line="Look into any dig, also drafts. Only its agency and its city office can change it." />
      <DigTable rows={rows} role="admin" showOrg empty={<p>No agency has added a dig yet.</p>} />
    </>
  );
}

export function TimeMap({ role }: { role: "city" | "admin" }) {
  const digs = usePlaceDigs();
  const { place, setPlace } = useStore();
  const fit = useMemo(() => [viewOf(place)], [place]);
  const [url, setUrl] = useUrlState();
  const [day, setDay] = useState(daysBetween(FIRST, SAMPLE_TODAY));
  const [active, setActive] = useState<string | null>(null);
  const date = addDays(FIRST, day);
  const open = useMemo(() => digs.filter((d) => (isPublic(d) || d.status === "in_review") && d.start_date <= date && (d.end_date >= date || (toneOf(d) === "late" && date <= SAMPLE_TODAY))), [digs, date]);
  const lines = useMemo(() => open.map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [open]);
  return (
    <>
      <PageTitle title="Map over time" line="Move the day to see which roads are open then, also digs that still wait for approval." />
      <div className="overflow-hidden rounded-lg border bg-surface">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b bg-soft px-4 py-3">
          <p className="w-32 font-semibold tabular-nums">{showDate(date)}</p>
          <input type="range" min={0} max={SPAN} value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="Day" aria-valuetext={showDate(date)} className="h-11 min-w-48 flex-1 touch-pan-y accent-primary" />
          <p className="w-24 text-sm tabular-nums">{count(open.length, "open dig")}</p>
          <Tip text="Go back to today's date"><Button size="sm" onClick={() => setDay(daysBetween(FIRST, SAMPLE_TODAY))}>Today</Button></Tip>
        </div>
        <DigMap digs={lines} active={active} fit={fit} onCity={setPlace} onHover={setActive} onPick={(id) => setUrl({ dig: id }, true)} className="h-[62svh]" />
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t bg-soft px-4 py-2.5">{(["late", "digging", "planned", "finished", "waiting"] as const).map((tone) => <ToneMark key={tone} tone={tone} />)}</div>
      </div>
      <DigSheet id={url.get("dig")} role={role} onClose={() => setUrl({ dig: null })} />
    </>
  );
}
