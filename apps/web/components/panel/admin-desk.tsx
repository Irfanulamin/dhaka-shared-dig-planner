"use client";
import { CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { useStore } from "@/lib/store";
import { citiesText } from "./admin-parts";
import { ROLE_ICON } from "./handoff";
import { Section } from "./parts";

/** What waits for the super admin, and what super admins did last. */
export function AdminDesk() {
  const requests = useStore((s) => s.requests).filter((r) => r.status === "waiting");
  const events = useStore((s) => s.audit).filter((a) => a.role === "admin").slice(0, 5);
  const Mark = ROLE_ICON.admin;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Section title="Waiting for you" line="Organisations that want to join.">
        {requests.length ? <ul className="scroll-thin max-h-[23rem] divide-y overflow-y-auto">{requests.map((r) => (
          <li key={r.id} className="grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
            <div className="min-w-0"><p className="truncate font-medium">{r.org_name}</p><p className="truncate text-sm text-muted">{r.person}, {citiesText(r.cities)}</p></div>
            <Tip text="Read the request and answer it"><Button asChild wide size="sm"><Link href={`/admin/requests?request=${r.id}`}>Read and answer</Link></Button></Tip>
          </li>
        ))}</ul> : <p className="flex min-h-32 items-center justify-center gap-2.5 p-6 text-sm text-balance"><CheckCircle size={22} weight="fill" className="shrink-0 text-finished" />Every request has an answer.</p>}
      </Section>
      <Section title="What super admins did" line="Newest first." action={<Tip text="See every change by everybody"><Button asChild size="sm"><Link href="/admin/log">Open the log</Link></Button></Tip>}>
        {events.length ? <ol className="divide-y">{events.map((e) => <li key={e.id} className="flex gap-3 px-4 py-2.5 text-sm"><Mark size={18} className="mt-0.5 shrink-0" /><div className="min-w-0"><p className="font-medium">{e.what}</p><p className="truncate text-muted tabular-nums">{e.entity}, {e.at}</p></div></li>)}</ol>
          : <p className="grid min-h-32 place-items-center p-6 text-sm text-muted">No super admin has changed anything yet.</p>}
      </Section>
    </div>
  );
}
