"use client";
import { CaretDown, PaperPlaneRight, Stop } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useSources, type AiAnswer } from "@/components/ai/sources";
import { Button } from "@/components/ui/button";
import { Tick } from "@/components/ui/tick";
import { count } from "@/lib/labels";
import { askChat, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DigCard } from "./dig-card";

type Answer = AiAnswer<{ found: boolean; parts: { text: string; sources: string[] }[] }> & { digs: string[]; asked: string };
type Turn = { id: number; question: string; steps: string[]; ms: number; answer?: Answer; problem?: string; stopped?: boolean };

// The chat lives as long as the tab, so looking at a dig on the map and coming back keeps it. Nothing of it is saved on the device.
const useChat = create<{ turns: Turn[] }>(() => ({ turns: [] }));
const change = (id: number, to: (t: Turn) => Partial<Turn>) => useChat.setState((s) => ({ turns: s.turns.map((t) => (t.id === id ? { ...t, ...to(t) } : t)) }));
const waits = (t?: Turn) => Boolean(t && !t.answer && !t.problem && !t.stopped);
let nextId = 1;
let running: AbortController | null = null;

async function send(question: string) {
  const id = nextId++;
  const before = useChat.getState().turns.filter((t) => t.answer && t.answer.model !== "fixed").slice(-3).map((t) => t.answer!.asked.slice(0, 300));
  const started = performance.now();
  const stop = (running = new AbortController());
  useChat.setState((s) => ({ turns: [...s.turns, { id, question, steps: [], ms: 0 }] }));
  try {
    const answer = await askChat<Answer>(question, before, (step) => change(id, (t) => ({ steps: [...t.steps, step] })), stop.signal);
    change(id, () => ({ answer, ms: performance.now() - started }));
  } catch (e) {
    change(id, () => (stop.signal.aborted ? { stopped: true } : { problem: (e as Error).message }));
  }
}

const MODEL: Record<string, string> = { "gemini-3.5-flash-lite": "Gemini", "openai/gpt-oss-120b": "gpt-oss on Groq", "@cf/openai/gpt-oss-120b": "gpt-oss on Cloudflare" };
const TRY = ["Why is Pragati Sarani blocked?", "Who digs in Chattogram now?", "May they dig a road in the monsoon?", "Who must give permission for a dig in Dhaka?"];

function Seconds() {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  return <span className="text-muted tabular-nums">{n} s</span>;
}

/** What the server did, one line for each step. With the answer they fold into one line. */
function Steps({ turn }: { turn: Turn }) {
  const [open, setOpen] = useState(false);
  if (waits(turn)) return (
    <div role="status" className="grid gap-1.5 text-sm">
      {turn.steps.map((s, i) => { const done = i < turn.steps.length - 1 || !s.startsWith("Writing"); return <p key={s} className="flex animate-[fade-in_0.35s_var(--ease-out)] gap-2.5 text-muted"><Tick on={done} className="mt-0.5 shrink-0" /><span className="min-w-0 text-pretty">{s}</span></p>; })}
      <p className="flex gap-2.5"><span aria-hidden className="mt-1 size-3 shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-primary" /><span>{turn.steps.length ? "Working" : "Reading the question"}</span><Seconds /></p>
    </div>
  );
  if (!turn.answer || !turn.steps.length) return null;
  return (
    <div className="text-sm text-muted">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-8 items-center gap-1.5 transition-colors hover:text-foreground pointer-coarse:min-h-11">
        <span className="tabular-nums">{MODEL[turn.answer.model] ? `Written by ${MODEL[turn.answer.model]}` : "Looked it up"} in {(turn.ms / 1000).toFixed(1)} s</span><CaretDown size={14} className={cn("transition-[rotate] duration-350 ease-out", open && "rotate-180")} />
      </button>
      <div inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-350 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}><ol className="grid gap-1 overflow-hidden">{turn.steps.map((s) => <li key={s} className="flex gap-2.5"><Tick on className="mt-0.5 shrink-0" /><span className="min-w-0 text-pretty">{s}</span></li>)}</ol></div>
    </div>
  );
}

function Reply({ turn, again }: { turn: Turn; again: (q: string) => void }) {
  const digs = useStore((s) => s.digs);
  const [all, setAll] = useState(false);
  const { answer } = turn;
  const { cite, list } = useSources(answer?.sources ?? []);
  const found = answer?.digs.flatMap((id) => digs.find((d) => d.id === id) ?? []) ?? [];
  if (turn.problem || turn.stopped) return (
    <div role={turn.problem ? "alert" : "status"} className="flex flex-wrap items-center gap-x-4 gap-y-2"><p className={cn("text-pretty", turn.problem && "text-late")}>{turn.problem ?? "You stopped this answer."}</p><Button size="sm" onClick={() => again(turn.question)}>Try again</Button></div>
  );
  return (
    <div className="grid gap-4">
      <Steps turn={turn} />
      {answer ? (
        <div aria-live="polite" className="grid gap-5">
          {answer.answer.found ? <div className="grid gap-3 text-lg leading-relaxed">{answer.answer.parts.map((p, i) => <p key={p.text} className="animate-[fade-in_0.5s_var(--ease-out)_backwards] text-pretty" style={{ animationDelay: `${i * 0.12}s` }}>{p.text}{cite(p.sources)}</p>)}</div>
            : <p className="text-lg text-pretty">{found.length ? (answer.used_fallback ? "There is no written answer right now, but these digs match your question." : "I could not find an answer to that, but these digs match your words.") : "I could not find that in the digs, the rules or the news reports I can read. Try the name of a road and its city."}</p>}
          {list}
          {found.length ? (
            <section>
              <h2 className="mb-2 text-sm text-muted">{count(found.length, "matching dig")}, open one on the map</h2>
              <div className="overflow-hidden rounded-lg border bg-surface">{found.slice(0, all ? undefined : 3).map((d) => <DigCard key={d.id} dig={d} />)}</div>
              {found.length > 3 && !all ? <Button size="sm" className="mt-2" onClick={() => setAll(true)}>Show {found.length - 3} more</Button> : null}
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function AskView() {
  const turns = useChat((s) => s.turns);
  const [text, setText] = useState("");
  const [hint, setHint] = useState("");
  const last = useRef<HTMLElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const busy = waits(turns.at(-1));
  // "Ask about it" on the front page comes here with the question already written.
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (!q) return;
    history.replaceState(null, "", location.pathname);
    if (!waits(useChat.getState().turns.at(-1))) void send(q.slice(0, 300));
  }, []);
  const ask = (question: string) => {
    const q = question.trim();
    if (busy) return;
    if (q.length < 2) { setHint("Write a few words, such as the name of the road."); return box.current?.focus(); }
    setText("");
    setHint("");
    void send(q);
    requestAnimationFrame(() => last.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
  };
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col px-4 pt-28">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.75rem)] leading-tight font-semibold tracking-tight">Ask the AI about a road</h1>
          <p className="mt-1.5 text-pretty text-muted">It reads the public digs of nine cities, the digging rules and news reports.</p>
        </div>
        <Button className={cn("shrink-0 transition-opacity", !turns.length && "invisible opacity-0")} onClick={() => { running?.abort(); useChat.setState({ turns: [] }); box.current?.focus(); }}>New chat</Button>
      </div>
      <div className="flex-1 py-8">
        {turns.length ? <div className="grid gap-10">{turns.map((t, i) => (
          <section key={t.id} ref={i === turns.length - 1 ? last : undefined} className={cn("grid scroll-mt-28 content-start gap-5", i === turns.length - 1 && i > 0 && "min-h-[calc(100svh-17rem)]")}>
            <p className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-primary px-4 py-2.5 break-words whitespace-pre-wrap text-on-primary">{t.question}</p>
            <Reply turn={t} again={ask} />
          </section>
        ))}</div> : <div className="grid gap-2 sm:grid-cols-2">{TRY.map((q) => <button key={q} type="button" onClick={() => ask(q)} className="min-h-14 rounded-lg border bg-surface px-4 py-3 text-left text-balance transition-colors hover:border-primary">{q}</button>)}</div>}
      </div>
      <form className="sticky bottom-0 -mx-4 bg-background px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); if (busy) running?.abort(); else ask(text); }}>
        <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-surface p-2 transition-colors focus-within:border-primary">
          <label htmlFor="ask" className="sr-only">Your question</label>
          <textarea id="ask" ref={box} rows={1} maxLength={300} value={text} placeholder={turns.length ? "Ask more, for example: when does it end?" : "Why is Mirpur Road blocked?"} aria-describedby="ask-hint" enterKeyHint="send"
            onChange={(e) => { setText(e.target.value); setHint(""); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }}
            className="scroll-thin field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-base outline-none placeholder:text-muted" />
          <button type="submit" aria-label={busy ? "Stop" : "Send"} className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-on-primary transition-[background-color,scale] duration-150 hover:bg-primary-hover active:scale-[0.97]">
            {[PaperPlaneRight, Stop].map((Mark, i) => <Mark key={i} size={20} weight="fill" aria-hidden className={cn("col-start-1 row-start-1 transition-[opacity,scale,filter] duration-350 ease-out", busy === Boolean(i) ? "scale-100 opacity-100 blur-none" : "scale-50 opacity-0 blur-[6px]")} />)}
          </button>
        </div>
        <p id="ask-hint" role={hint ? "alert" : undefined} className={cn("mt-1.5 min-h-5 text-[0.8125rem] leading-5", hint ? "text-late" : "text-muted")}>{hint || "Answers can be wrong, so each one shows where it comes from."}</p>
      </form>
    </main>
  );
}
