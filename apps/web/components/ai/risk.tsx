"use client";
import { ArrowCounterClockwise, CheckCircle, HandPalm, Warning } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Dig } from "@/lib/sample/data";
import { api, useStore } from "@/lib/store";
import { useSources, type AiAnswer } from "./sources";

type Risk = { verdict: "go" | "careful" | "stop"; opinion: string; risks: { title: string; why: string; sources: string[] }[]; next_step: string };
const VERDICT = { go: { icon: CheckCircle, text: "Looks fine", color: "text-finished" }, careful: { icon: Warning, text: "Approve only with care", color: "text-amber" }, stop: { icon: HandPalm, text: "Not ready yet", color: "text-late" } };

/** "What could go wrong?" The officer reads it, and still decides alone. */
export function RiskPanel({ dig }: { dig: Dig }) {
  const aiOn = useStore((s) => s.aiOn);
  const [data, setData] = useState<AiAnswer<Risk> | null>(null);
  const [problem, setProblem] = useState("");
  const [seconds, setSeconds] = useState(0);
  const ask = useCallback(async () => {
    setProblem("");
    setData(null);
    setSeconds(0);
    try { setData(await api(`/digs/${dig.id}/risk`, "POST", {})); } catch (e) { setProblem((e as Error).message); }
  }, [dig.id]);
  useEffect(() => { void ask(); }, [ask, aiOn]);
  const busy = !data && !problem;
  useEffect(() => {
    if (!busy) return;
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(tick);
  }, [busy]);
  const { cite, list } = useSources(data?.sources ?? []);

  if (problem) return <div className="grid justify-items-start gap-3 text-sm"><p>{problem}</p><Button size="sm" onClick={ask}><ArrowCounterClockwise size={15} />Try again</Button></div>;
  if (!data) return <p role="status" className="flex justify-between gap-4 text-sm"><span className="animate-pulse">Reading the plan, the notes and the rules</span><span className="text-muted tabular-nums">{seconds} s</span></p>;
  const { verdict, opinion, risks, next_step } = data.answer;
  const look = VERDICT[verdict];
  return (
    <div className="grid animate-[fade-in_0.5s_var(--ease-out)] gap-5">
      <div><p className="flex items-center gap-2 text-lg font-semibold"><look.icon size={24} weight="fill" className={look.color} />{look.text}</p><p className="mt-1.5 text-pretty">{opinion}</p></div>
      {risks.length ? <ul className="grid gap-3.5">{risks.map((r) => <li key={r.title + r.why}>{data.used_fallback ? null : <p className="font-medium">{r.title}</p>}<p className="mt-0.5 text-sm text-pretty text-muted">{r.why}{cite(r.sources)}</p></li>)}</ul> : null}
      <p className="rounded-md bg-soft p-3 text-sm text-pretty"><span className="font-medium">Next step: </span>{next_step}</p>
      {list}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <p>{data.used_fallback ? (aiOn ? "The AI did not answer, so the fixed rules wrote this." : "The AI is switched off, so the fixed rules wrote this.") : `Written by ${data.model}. It can be wrong, and you decide.`}</p>
        {data.used_fallback && aiOn ? <Button size="sm" onClick={ask}><ArrowCounterClockwise size={15} />Ask the AI again</Button> : null}
      </div>
    </div>
  );
}
