"use client";
import { ArrowRight, CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { SAMPLE_TODAY, type Role } from "@/lib/sample/data";
import { CITIES } from "@/lib/places";
import { orgName, useBase, usePlaceDigs, useStore } from "@/lib/store";
import { eventsFor, isTask, turnOf } from "@/lib/turn";
import { ROLE_ICON } from "./handoff";
import { Section } from "./parts";

const LIST: Record<Role, string> = { agency: "/agency", ngo: "/ngo", city: "/city/queue" };
const EMPTY: Record<Role, string> = {
  agency: "Nothing waits for you. The community groups or the city act next.",
  ngo: "You have looked at everything. New digs show here when an agency sends them.",
  city: "Every dig has a decision. New ones show here after the community has looked.",
};

/** The base all three roles share: what waits for me, and what the other two just did. */
export function Desk({ role }: { role: Role }) {
  const { audit, agency, orgs, place } = useStore();
  const digs = usePlaceDigs();
  const base = useBase();
  const tasks = digs.flatMap((d) => { const turn = turnOf(d, base); return turn && isTask(d, turn, role, agency, SAMPLE_TODAY) ? [{ d, turn }] : []; });
  const events = eventsFor(audit, digs, role, agency, place).slice(0, 5);
  return (
    <div className="mb-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Section title="Your turn" line="The others wait until you have done these.">
        {tasks.length ? (
          <ul className="scroll-thin max-h-[23rem] divide-y overflow-y-auto">{tasks.map(({ d, turn }) => (
            <li key={d.id} className="grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
              <div className="min-w-0"><p className="font-medium text-pretty">{turn.text}</p><p className="truncate text-sm text-muted">{d.title}, {d.road}{place === "all" ? `, ${CITIES[d.city].name}` : ""}{role === "agency" ? "" : `, ${orgName(orgs, d.org_id)}`}</p></div>
              <Tip text={turn.text}><Button asChild wide size="sm"><Link href={turn.merge && role === "agency" ? `/agency/merges/${turn.merge}` : `${LIST[role]}?dig=${d.id}`}>{turn.button}<ArrowRight size={14} /></Link></Button></Tip>
            </li>
          ))}</ul>
        ) : <p className="flex min-h-32 items-center justify-center gap-2.5 p-6 text-sm text-balance"><CheckCircle size={22} weight="fill" className="shrink-0 text-finished" />{EMPTY[role]}</p>}
      </Section>
      <Section title="What everyone did" line={role === "agency" ? "On your digs, newest first." : "Newest first."}>
        {events.length ? (
          <ol className="divide-y">{events.map((e) => {
            const Mark = ROLE_ICON[e.role];
            return <li key={e.id} className="flex gap-3 px-4 py-2.5 text-sm"><Mark size={18} className="mt-0.5 shrink-0" /><div className="min-w-0"><p><span className="font-medium">{e.who.replace("Sample ", "").replace(/^\w/, (c) => c.toUpperCase())}</span> {e.what.charAt(0).toLowerCase() + e.what.slice(1)}</p><p className="truncate text-muted tabular-nums">{e.entity}{(() => { const d = place === "all" ? digs.find((x) => x.id === e.dig_id) : undefined; return d ? ` in ${CITIES[d.city].name}` : ""; })()}, {e.at.slice(11)}{e.at.startsWith(SAMPLE_TODAY) ? "" : ` on ${e.at.slice(8, 10)} December`}</p></div></li>;
          })}</ol>
        ) : <p className="grid min-h-32 place-items-center p-6 text-sm text-muted">Nothing has happened on your digs yet.</p>}
      </Section>
    </div>
  );
}
