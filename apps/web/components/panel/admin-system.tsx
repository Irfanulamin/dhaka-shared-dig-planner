"use client";
import { ArrowClockwise, CheckCircle, XCircle } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { Tip } from "@/components/ui/tooltip";
import { act, api } from "@/lib/store";
import { toast } from "@/lib/toast";
import { Grid, Note, PageTitle, Section } from "./parts";

type Facts = {
  database: { where: string; ms: number }; ai: { name: string; by: string; on: boolean; used: number; most: number; resets: string }[];
  library: { pieces: number; vectors: number; documents: number }; places: { on: boolean; used: number; most: number; resets: string | null }; photos: boolean;
};

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit", hour12: true });
const dayOf = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(at);
/** "2:00 pm", or "tomorrow, 2:00 pm". The page looks at the clock every minute. */
const again = (resets: string, now: number) => { const at = Date.parse(resets); return `${dayOf(at) === dayOf(now) ? "" : "tomorrow, "}${clock.format(at)}`; };

/** One service in one calm row: its name, how much is left of today, and when it is full again. */
function Used({ name, line, on, used, most, resets, now }: { name: string; line: string; on: boolean; used: number; most: number; resets: string | null; now: number }) {
  const left = Math.max(0, most - used);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2.5 py-4 sm:grid-cols-[12rem_minmax(0,1fr)_8.5rem]">
      <div className="min-w-0"><p className="font-medium">{name}</p><p className="truncate text-sm text-muted">{line}</p></div>
      <div role="meter" aria-label={`${name}, left today`} aria-valuemin={0} aria-valuemax={most} aria-valuenow={on ? left : 0} className="h-2.5 overflow-hidden rounded-full bg-page max-sm:order-3 max-sm:col-span-2"><div className="h-full origin-left rounded-full bg-brand transition-[scale] duration-500 ease-out" style={{ scale: `${on ? left / most : 0} 1` }} /></div>
      <div className="text-right tabular-nums"><p className="font-medium">{on ? `${left} left` : "Not connected"}</p>{on ? <p className="text-sm text-muted">{resets && left < most ? `Full ${again(resets, now)}` : `of ${most} today`}</p> : null}</div>
    </li>
  );
}
const Link = ({ on, name, text }: { on: boolean; name: string; text: string }) => (
  <li className="flex items-start gap-3 rounded-2xl bg-soft p-3.5 text-sm">{on ? <CheckCircle size={20} weight="fill" className="shrink-0 text-finished" /> : <XCircle size={20} className="shrink-0 text-muted" />}<div><p className="font-medium">{name}</p><p className="text-pretty text-muted tabular-nums">{text}</p></div></li>
);

export function System() {
  const [facts, setFacts] = useState<Facts | null>(null);
  const [problem, setProblem] = useState("");
  const load = useCallback(() => { setProblem(""); api<Facts>("/system").then(setFacts).catch((e: Error) => setProblem(e.message)); }, []);
  useEffect(load, [load]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  return (
    <>
      <PageTitle title="System" line="What is connected, and how much of today's free amount is left." action={<Tip text="Ask the server again"><Button onClick={load}><ArrowClockwise size={16} />Check again</Button></Tip>} />
      <Grid>
        {problem ? <div role="alert" className="lg:col-span-12"><Note icon={XCircle} tone="bad">{problem}</Note></div> : null}
        <Section title="Left for today" line="When one AI is used up, the next one answers.">
          {facts ? <ul className="divide-y">{facts.ai.map((a, i) => <Used key={a.name} name={a.by} line={["Asked first", "Asked second", "Asked third"][i]!} on={a.on} used={a.used} most={a.most} resets={a.resets} now={now} />)}<Used name="Barikoi" line="Place search" on={facts.places.on} used={facts.places.used} most={facts.places.most} resets={facts.places.resets} now={now} /></ul> : <div aria-hidden className="h-64 animate-pulse rounded-2xl bg-soft" />}
        </Section>
        <Section title="Connected">
          {facts ? <ul className="grid gap-2.5 md:grid-cols-3">
            <Link on name="Database" text={`${facts.database.where}. It answered in ${facts.database.ms} ms.`} />
            <Link on={facts.library.pieces > 0} name="Library for the AI" text={`${facts.library.documents} documents in ${facts.library.pieces} pieces, ${facts.library.vectors} ready to search by meaning.`} />
            <Link on={facts.photos} name="Pictures" text={facts.photos ? "Everybody can add a profile picture." : "No picture storage is connected yet."} />
          </ul> : <div aria-hidden className="h-20 animate-pulse rounded-2xl bg-soft" />}
        </Section>
        <Section title="Start the sample again" line="Every change by everybody is forgotten, also new organisations and users.">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3"><HoldButton label="Hold to start again" busy="Starting again" onDone={async () => { if (await act.reset()) toast.success("The sample is fresh again", "All roadworks, accounts and rules are back at the start."); }} /><p className="text-sm text-muted">Hold it for two seconds. This cannot be undone.</p></div>
        </Section>
      </Grid>
    </>
  );
}
