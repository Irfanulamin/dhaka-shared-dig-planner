"use client";
import { ArrowRight, PencilLine } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { CITIES } from "@/lib/places";
import { clashesOf, orgName, usePlaceDigs, useStore } from "@/lib/store";
import { Desk } from "./desk";
import { ClashRow } from "./dig-sheet";
import { DigTable } from "./dig-table";
import { PageTitle, Section } from "./parts";

const NewButton = () => <Tip text="Draw it on the map and check for clashes"><Button asChild kind="primary"><Link href="/agency/digs/new"><PencilLine size={16} />Plan a dig</Link></Button></Tip>;

export function MyDigs() {
  const { agency, orgs } = useStore();
  const digs = usePlaceDigs();
  const rows = digs.filter((d) => d.org_id === agency);
  return (
    <>
      <PageTitle title="My digs" line={`Everything ${orgName(orgs, agency)} has planned, started or finished.`} action={<NewButton />} />
      <Desk role="agency" />
      <DigTable key={agency} rows={rows} role="agency" empty={<><p>Your agency has no digs yet.</p><NewButton /></>} />
    </>
  );
}

export function Clashes() {
  const { rules, agency, merges, suggestMerge } = useStore();
  const digs = usePlaceDigs();
  const router = useRouter();
  const pairs = useMemo(() => clashesOf(digs, rules).filter((p) => p.a.org_id === agency || p.b.org_id === agency), [digs, rules, agency]);
  return (
    <>
      <PageTitle title="Clashes" line="Digs of yours that meet another plan. The other agency stays hidden until you both say yes to a shared dig." />
      <Section title="Waiting for you" line="High means the same stretch of road. Low means the lines only cross.">
        {pairs.length ? (
          <ul className="divide-y">{pairs.map((p) => {
            const mine = p.a.org_id === agency ? p.a : p.b;
            const known = merges.find((m) => m.dig_ids.includes(p.a.id) && m.dig_ids.includes(p.b.id));
            const share = p.kind === "plans" && p.severity === "high";
            return (
              <li key={p.key} className="grid items-center gap-x-6 gap-y-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_12rem]">
                <div className="min-w-0"><p className="truncate font-medium">{mine.title}</p><p className="truncate text-sm text-muted">Yours, {mine.road}, {CITIES[mine.city].name}</p></div>
                <ClashRow pair={p} mine={mine} hide />
                {share ? <Button wide onClick={() => router.push(`/agency/merges/${suggestMerge(p.a.id, p.b.id)}`)}>{known?.status === "declined" ? "Suggest it again" : "See the shared dig"}<ArrowRight size={15} /></Button>
                  : <Button wide asChild><Link href={`/agency?dig=${mine.id}`}>Open my dig</Link></Button>}
              </li>
            );
          })}</ul>
        ) : <div className="grid min-h-48 place-content-center justify-items-center gap-3 p-6 text-center"><p className="text-balance">None of your digs meets another plan.</p><NewButton /></div>}
      </Section>
    </>
  );
}
