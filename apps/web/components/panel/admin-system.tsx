"use client";
import { ArrowClockwise, CheckCircle, XCircle } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { Tip } from "@/components/ui/tooltip";
import { act, api } from "@/lib/store";
import { toast } from "@/lib/toast";
import { PageTitle, Section } from "./parts";

type Facts = {
  database: { where: string; ms: number }; ai: { name: string; by: string; on: boolean; used: number; most: number }[];
  library: { pieces: number; vectors: number; documents: number }; places: { on: boolean; used: number; most: number }; photos: boolean;
};

/** How much of today's free amount is gone. */
function Used({ name, line, on, used, most }: { name: string; line: string; on: boolean; used: number; most: number }) {
  const n = Math.min(used, most);
  return (
    <li className="grid items-center gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[14rem_minmax(0,1fr)_7rem]">
      <div className="min-w-0"><p className="font-medium">{name}</p><p className="truncate text-[0.8125rem] text-muted">{line}</p></div>
      <div role="meter" aria-label={`${name}, used today`} aria-valuemin={0} aria-valuemax={most} aria-valuenow={n} className="h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full origin-left rounded-full bg-primary transition-[scale] duration-500 ease-out" style={{ scale: `${on ? n / most : 0} 1` }} /></div>
      <p className="text-sm tabular-nums sm:text-right">{on ? `${n} of ${most}` : "Not connected"}</p>
    </li>
  );
}
const Link = ({ on, name, text }: { on: boolean; name: string; text: string }) => (
  <li className="flex items-start gap-3 px-4 py-3 text-sm">{on ? <CheckCircle size={20} weight="fill" className="shrink-0 text-finished" /> : <XCircle size={20} className="shrink-0 text-muted" />}<div><p className="font-medium">{name}</p><p className="text-pretty text-muted tabular-nums">{text}</p></div></li>
);

export function System() {
  const [facts, setFacts] = useState<Facts | null>(null);
  const [problem, setProblem] = useState("");
  const load = useCallback(() => { setProblem(""); api<Facts>("/system").then(setFacts).catch((e: Error) => setProblem(e.message)); }, []);
  useEffect(load, [load]);
  return (
    <>
      <PageTitle title="System" line="What is connected, and how much of today's free amount is used up." action={<Tip text="Ask the server again"><Button onClick={load}><ArrowClockwise size={16} />Check again</Button></Tip>} />
      <div className="grid gap-6">
        {problem ? <p role="alert" className="flex items-center gap-3 rounded-lg border bg-surface p-4 text-sm"><XCircle size={20} className="shrink-0 text-late" />{problem}</p> : null}
        <Section title="Used today" line="When one AI is used up or down, the next one answers. The fixed rules come last.">
          {facts ? <ul className="divide-y">{facts.ai.map((a, i) => <Used key={a.name} name={a.by} line={`${["Asked first", "Asked second", "Asked third"][i]}, ${a.name.split("/").at(-1)}`} on={a.on} used={a.used} most={a.most} />)}<Used name="Barikoi" line="Place search on the live map" on={facts.places.on} used={facts.places.used} most={facts.places.most} /></ul> : <div aria-hidden className="h-64 animate-pulse bg-soft" />}
        </Section>
        <Section title="Connected">
          {facts ? <ul className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
            <Link on name="Database" text={`${facts.database.where}. It answered in ${facts.database.ms} ms.`} />
            <Link on={facts.library.pieces > 0} name="Library for the AI" text={`${facts.library.documents} documents in ${facts.library.pieces} pieces, ${facts.library.vectors} ready to search by meaning.`} />
            <Link on={facts.photos} name="Photos" text={facts.photos ? "Crews can add photos." : "No photo storage is connected yet."} />
          </ul> : <div aria-hidden className="h-20 animate-pulse bg-soft" />}
        </Section>
        <Section title="Start the sample again" line="Every change by everybody is forgotten, also new organisations and users.">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4"><HoldButton label="Hold to start again" busy="Starting again" onDone={async () => { if (await act.reset()) toast.success("The sample is fresh again", "All digs, accounts and rules are back at the start."); }} /><p className="text-sm text-muted">Hold it for two seconds. This cannot be undone.</p></div>
        </Section>
      </div>
    </>
  );
}
