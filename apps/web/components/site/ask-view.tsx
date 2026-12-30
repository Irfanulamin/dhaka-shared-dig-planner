"use client";
import { useState } from "react";
import { useSources, type AiAnswer } from "@/components/ai/sources";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { count } from "@/lib/labels";
import { api, useStore } from "@/lib/store";
import { DigCard } from "./dig-card";

type Answer = AiAnswer<{ found: boolean; parts: { text: string; sources: string[] }[] }> & { digs: string[] };
const TRY = ["Why is Pragati Sarani blocked?", "Who digs in Chattogram now?", "May they dig a road in the monsoon?"];

export function AskView() {
  const digs = useStore((s) => s.digs);
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [problem, setProblem] = useState("");
  const ask = async (question: string) => {
    if (question.trim().length < 3) return setProblem("Write a few words, such as the name of the road.");
    setText(question);
    setAsked(question);
    setAnswer(null);
    setProblem("");
    try { setAnswer(await api<Answer>("/ask", "POST", { question: question.trim() })); } catch (e) { setProblem((e as Error).message); setAsked(""); }
  };
  const { cite, list } = useSources(answer?.sources ?? []);
  const found = answer?.digs.flatMap((id) => digs.find((d) => d.id === id) ?? []) ?? [];
  return (
    <main className="mx-auto min-h-svh max-w-2xl px-4 pt-28 pb-16">
      <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.75rem)] leading-tight font-semibold tracking-tight">Ask about a road</h1>
      <form className="mt-6" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <Field label="Your question" placeholder="Why is Mirpur Road blocked?" value={text} maxLength={200} onChange={(e) => { setText(e.target.value); setProblem(""); }} error={problem || undefined} hint="Answers can be wrong, so each one shows where it comes from" />
        <Button type="submit" kind="primary" disabled={Boolean(asked) && !answer}>Ask</Button>
      </form>
      <div aria-live="polite" className="mt-8 min-h-80">
        {!asked ? <div className="flex flex-wrap gap-2">{TRY.map((q) => <Button key={q} onClick={() => void ask(q)}>{q}</Button>)}</div>
          : !answer ? <p className="animate-pulse">Looking through the digs and the rules</p>
          : (
            <div className="grid animate-[fade-in_0.5s_var(--ease-out)] gap-6">
              {answer.answer.found ? <div className="grid gap-3 text-lg leading-relaxed">{answer.answer.parts.map((p) => <p key={p.text} className="text-pretty">{p.text}{cite(p.sources)}</p>)}</div>
                : <p className="text-lg text-pretty">{found.length ? (answer.used_fallback ? "There is no written answer right now, but these digs match your question." : "I could not find an answer to that, but these digs match your words.") : "I could not find anything about that. Try the name of the road and the city."}</p>}
              {list}
              {found.length ? <section><h2 className="mb-2 text-sm text-muted">{count(found.length, "matching dig")}</h2><div className="overflow-hidden rounded-lg border bg-surface">{found.map((d) => <DigCard key={d.id} dig={d} />)}</div></section> : null}
            </div>
          )}
      </div>
    </main>
  );
}
