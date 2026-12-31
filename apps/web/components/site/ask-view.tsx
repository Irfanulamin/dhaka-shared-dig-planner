"use client";
import { ArrowCounterClockwise, Barricade, CaretDown, ChatText, ClockCounterClockwise, MapTrifold, NotePencil, PaperPlaneRight, PencilLine, Scales, SealCheck, Stop, type Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { Orb, type Mood } from "@/components/ai/orb";
import { useSources, type AiAnswer } from "@/components/ai/sources";
import { Button } from "@/components/ui/button";
import { Tick } from "@/components/ui/tick";
import { count } from "@/lib/labels";
import type { Roadwork } from "@/lib/sample/data";
import { askChat, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { RoadworkCard } from "./roadwork-card";

type Answer = AiAnswer<{ found: boolean; parts: { text: string; sources: string[] }[] }> & { roadworks: string[]; asked: string };
type Turn = { id: number; question: string; steps: string[]; ms: number; answer?: Answer; problem?: string; stopped?: boolean };

// The chat lives as long as the tab, so looking at a roadwork on the map and coming back keeps it. Nothing of it is saved on the device.
const useChat = create<{ turns: Turn[]; /** The chat before this one, so "New chat" can be taken back. */ last: Turn[] }>(() => ({ turns: [], last: [] }));
const change = (id: number, to: (t: Turn) => Partial<Turn>) => useChat.setState((s) => ({ turns: s.turns.map((t) => (t.id === id ? { ...t, ...to(t) } : t)) }));
const waits = (t?: Turn) => Boolean(t && !t.answer && !t.problem && !t.stopped);
let nextId = 1;
let running: AbortController | null = null;
// How often each question was asked in this tab, so a second answer brings something new, also in a new chat.
const times = new Map<string, number>();

async function send(question: string) {
  const id = nextId++;
  const before = useChat.getState().turns.filter((t) => t.answer && t.answer.model !== "fixed").slice(-3).map((t) => t.answer!.asked.slice(0, 300));
  const started = performance.now(), same = question.toLowerCase().replace(/[\s?.!]+/g, " ").trim(), again = times.get(same) ?? 0;
  const stop = (running = new AbortController());
  useChat.setState((s) => ({ turns: [...s.turns, { id, question, steps: [], ms: 0 }] }));
  try {
    const answer = await askChat<Answer>(question, before, Math.min(again, 9), (step) => change(id, (t) => ({ steps: [...t.steps, step] })), stop.signal);
    times.set(same, again + 1);
    change(id, () => ({ answer, ms: performance.now() - started }));
  } catch (e) {
    change(id, () => (stop.signal.aborted ? { stopped: true } : { problem: (e as Error).message }));
  }
}

const MODEL: Record<string, string> = { "gemini-3.5-flash-lite": "Gemini", "openai/gpt-oss-120b": "gpt-oss on Groq", "@cf/openai/gpt-oss-120b": "gpt-oss on Cloudflare" };
const TRY: { icon: Icon; text: string }[] = [
  { icon: Barricade, text: "Why is Pragati Sarani blocked?" }, { icon: MapTrifold, text: "Which roadworks are going on in Bangladesh right now?" },
  { icon: Scales, text: "May they open a road in the monsoon?" }, { icon: SealCheck, text: "Who must give permission for a roadwork in Dhaka?" },
];

function Seconds() {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  return <span className="ml-auto text-sm text-muted tabular-nums">{n} s</span>;
}

/** The way every answer goes. The server names each step when it is done, and `is` finds the step that a line belongs to. */
const WAY: { icon: Icon; does: string; is: RegExp }[] = [
  { icon: ChatText, does: "Reading your question", is: /^Understood/ },
  { icon: Barricade, does: "Looking through the roadworks", is: /roadwork/ },
  { icon: Scales, does: "Looking through the rules and news", is: /passage|rules/ },
  { icon: PencilLine, does: "Writing the answer", is: /^(Writing|Checked)/ },
];
const placeOf = (line: string) => WAY.findIndex((w) => w.is.test(line));

/** All four steps stand there from the start, so the bubble keeps its size while they are done one after another. On a phone each row has room for two lines. */
function Working({ steps }: { steps: string[] }) {
  const seen = steps.map(placeOf), active = Math.min(WAY.length - 1, Math.max(-1, ...seen.map((n) => (n === WAY.length - 1 ? n - 1 : n))) + 1);
  return (
    <div role="status" className={cn(BUBBLE, "w-full max-w-xl animate-[page-in_0.35s_var(--ease-out)]")}>
      <p className="flex items-center gap-3 font-medium">OG is looking it up<Seconds /></p>
      <ol className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1">{WAY.map((w, i) => {
        const done = i < active, now = i === active, says = steps[seen.lastIndexOf(i)];
        return (
          <li key={w.does} aria-current={now ? "step" : undefined} className={cn("flex h-11 min-w-0 items-center gap-3 text-[0.9375rem] leading-5 transition-opacity duration-500 sm:h-10", !done && !now && "opacity-40")}>
            <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-500", done ? "bg-primary text-on-primary" : "bg-mint text-primary")}>
              <w.icon size={17} className={cn("col-start-1 row-start-1 transition-[opacity,scale] duration-350 ease-out", done && "scale-50 opacity-0")} /><Tick on={done} className="col-start-1 row-start-1 size-4" />
            </span>
            <span title={done ? says : undefined} className={cn("line-clamp-2 min-w-0 break-words sm:line-clamp-1", now && "shimmer")}>{(done && says) || w.does}</span>
          </li>
        );
      })}</ol>
    </div>
  );
}

/** With the answer the steps fold into one line. */
function Steps({ turn }: { turn: Turn }) {
  const [open, setOpen] = useState(false);
  if (!turn.answer || !turn.steps.length) return null;
  return (
    <div className="pl-1 text-sm text-muted">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-8 items-center gap-1.5 transition-colors hover:text-foreground pointer-coarse:min-h-11">
        <span className="tabular-nums">{MODEL[turn.answer.model] ? `Answered with ${MODEL[turn.answer.model]}` : "Looked it up"} in {(turn.ms / 1000).toFixed(1)} s</span><CaretDown size={14} className={cn("transition-[rotate] duration-350 ease-out", open && "rotate-180")} />
      </button>
      <div inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-350 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}><ol className="grid gap-1.5 overflow-hidden">{turn.steps.map((s) => { const Mark = WAY[placeOf(s)]?.icon ?? ClockCounterClockwise; return <li key={s} className="flex gap-2.5"><Mark size={18} aria-hidden className="mt-px shrink-0 text-primary" /><span className="min-w-0 text-pretty">{s}</span></li>; })}</ol></div>
    </div>
  );
}

// Answers that have been written out once. Coming back from the map shows them at once.
const said = new Set<number>();
const wordsOf = (t: Turn) => t.answer?.answer.parts.flatMap((p) => p.text.split(" ")).length ?? 0;

/** How many words stand there by now. They come in small bunches like speech, with a short rest after a full stop. A long answer runs faster, so nobody waits for more than about three seconds. */
function useWriting(turn: Turn) {
  const total = wordsOf(turn);
  const [shown, setShown] = useState(() => (said.has(turn.id) ? Infinity : 0));
  useEffect(() => {
    if (!turn.answer || said.has(turn.id)) return;
    const words = turn.answer.answer.parts.flatMap((p) => p.text.split(" ")), step = Math.min(45, 2600 / Math.max(words.length, 1));
    const finish = () => { said.add(turn.id); setShown(Infinity); };
    let at = 0, wait: ReturnType<typeof setTimeout>;
    const next = () => {
      const size = Math.min(1 + Math.floor(Math.random() * 3), words.length - at);
      at += size;
      setShown(at);
      if (at >= words.length) wait = setTimeout(finish, 350);
      else wait = setTimeout(next, step * size * (/[.?!]$/.test(words[at - 1]!) ? 3 : 1));
    };
    wait = setTimeout(matchMedia("(prefers-reduced-motion: reduce)").matches || !words.length ? finish : next, 60);
    return () => clearTimeout(wait);
  }, [turn.answer, turn.id]);
  return { shown, talking: Boolean(turn.answer) && shown < Infinity && total > 0 };
}

/** OG on the left and its bubble beside it. Only the newest ball is drawn moving. */
function Reply({ turn, newest, again }: { turn: Turn; newest: boolean; again: (q: string) => void }) {
  const { shown, talking } = useWriting(turn);
  const mood: Mood = waits(turn) ? "thinking" : talking ? "talking" : "idle";
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 sm:gap-x-4">
      <Orb live={newest} rests mood={mood} className="mt-1 size-9 sm:size-11" />
      <Said turn={turn} shown={shown} talking={talking} again={again} />
    </div>
  );
}

const BUBBLE = "w-fit max-w-full rounded-3xl rounded-tl-md border bg-surface px-4 py-3 sm:px-5 sm:py-4";
const ROW = 3.75, FEW = 3, MOST = 6;

/** Three roadworks first. "Show more" lets the box grow to six, and the rest is scrolled inside it. */
function Roadworks({ found }: { found: Roadwork[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ top: false, end: false });
  const look = () => { const el = box.current; if (el) setEdge({ top: el.scrollTop > 2, end: el.scrollTop + el.clientHeight < el.scrollHeight - 2 }); };
  const rows = Math.min(found.length, open ? MOST : FEW), scrolls = open && found.length > MOST, fade = (on: boolean) => (scrolls && on ? "transparent" : "#000");
  return (
    <section className="animate-[fade-in_0.5s_var(--ease-out)]">
      <h2 className="mb-2 text-sm text-muted">{count(found.length, "matching roadwork")}, open one on the map</h2>
      <div className="overflow-hidden rounded-lg border bg-surface">
        <div ref={box} onScroll={look} onTransitionEnd={look} tabIndex={scrolls ? 0 : undefined} role={scrolls ? "region" : undefined} aria-label={scrolls ? "All matching roadworks" : undefined}
          className={cn("scroll-thin px-1.5 transition-[height] duration-550 ease-out", scrolls ? "overflow-y-auto" : "overflow-hidden")}
          style={{ height: `${rows * ROW}rem`, maskImage: `linear-gradient(${fade(edge.top)}, #000 1.5rem, #000 calc(100% - 1.5rem), ${fade(edge.end)})` }}>
          {found.map((d, i) => <div key={d.id} inert={!open && i >= FEW} className="grid h-15 content-center"><RoadworkCard roadwork={d} inList /></div>)}
        </div>
      </div>
      {found.length > FEW ? <Button size="sm" className="mt-2" aria-expanded={open} onClick={() => { if (open) box.current?.scrollTo({ top: 0 }); setOpen(!open); }}>{open ? "Show fewer" : `Show ${found.length - FEW} more`}</Button> : null}
    </section>
  );
}

function Said({ turn, shown, talking, again }: { turn: Turn; shown: number; talking: boolean; again: (q: string) => void }) {
  const roadworks = useStore((s) => s.roadworks);
  const { answer } = turn;
  const { cite, list } = useSources(answer?.sources ?? []);
  const [fresh] = useState(() => !said.has(turn.id));
  let at = 0;
  const lines = (answer?.answer.parts ?? []).map((p) => { const from = at, words = p.text.split(" "); at += words.length; return { ...p, words, from, to: at }; });
  const found = answer?.roadworks.flatMap((id) => roadworks.find((d) => d.id === id) ?? []) ?? [];
  if (turn.problem || turn.stopped) return (
    <div role={turn.problem ? "alert" : "status"} className={cn(BUBBLE, "flex flex-wrap items-center gap-x-4 gap-y-2")}><p className={cn("text-pretty", turn.problem && "text-late")}>{turn.problem ?? "You stopped this answer."}</p><Button size="sm" onClick={() => again(turn.question)}>Try again</Button></div>
  );
  if (!answer) return <Working steps={turn.steps} />;
  const enter = fresh && "animate-[fade-in_0.5s_var(--ease-out)]";
  return (
    <div className={cn("grid items-start gap-x-12 gap-y-5", found.length > 0 && "lg:grid-cols-[minmax(0,1fr)_24rem]")}>
      <div aria-live="polite" aria-busy={talking} className="grid max-w-3xl gap-3">
        <div className={BUBBLE}>
          {answer.answer.found ? <div className="grid gap-3 text-lg leading-relaxed">{lines.map((p) => (p.from < shown || p.from === 0) ? (
            <p key={p.text}>{p.words.slice(0, Math.max(0, shown - p.from)).map((w, n) => <span key={n} className={cn(fresh && "og-word")}>{n ? " " : ""}{w}</span>)}{shown >= p.to ? <span className={cn(fresh && "og-word")}>{cite(p.sources)}</span> : null}{shown < p.to || (!shown && p.from === 0) ? <span aria-hidden className="ml-1 inline-block h-[1em] w-0.5 translate-y-[0.15em] rounded-full bg-primary" /> : null}</p>
          ) : null)}</div>
            : <p className="text-lg text-pretty">{found.length ? (answer.used_fallback ? "There is no written answer right now, but these roadworks match your question." : "I could not find an answer to that, but these roadworks match your words.") : "I could not find that in the roadworks, the rules or the news reports I can read. Try the name of a road and its district."}</p>}
        </div>
        {talking ? null : <div className={cn("grid gap-3", enter)}><Steps turn={turn} />{list}</div>}
      </div>
      {found.length ? <Roadworks found={found} /> : null}
    </div>
  );
}

export function AskView() {
  const turns = useChat((s) => s.turns);
  const earlier = useChat((s) => s.last);
  const [leaving, setLeaving] = useState(false);
  /** The page fades for a moment, then the other chat stands there. */
  const change = (to: () => void) => {
    setLeaving(true);
    setTimeout(() => { to(); scrollTo(0, 0); setLeaving(false); }, 180);
  };
  const fresh = () => change(() => { running?.abort(); setText(""); setHint(""); useChat.setState((s) => ({ turns: [], last: s.turns.filter((t) => t.answer) })); box.current?.focus({ preventScroll: true }); });
  const takeBack = () => change(() => useChat.setState((s) => ({ turns: s.last, last: [] })));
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
    <main className="site-page site-in flex flex-col">
      <div className={cn("flex flex-1 flex-col pt-2 pb-6 transition-opacity sm:py-8 duration-180", leaving && "opacity-0")}>
        {turns.length ? <div className="grid gap-10"><h1 className="sr-only">Ask OG about a road</h1>{turns.map((t, i) => (
          <section key={t.id} ref={i === turns.length - 1 ? last : undefined} className={cn("grid scroll-mt-28 content-start gap-5", i === turns.length - 1 && i > 0 && "min-h-[calc(100svh-17rem)]")}>
            <p className="ml-auto max-w-[85%] animate-[page-in_0.35s_var(--ease-out)] rounded-3xl rounded-br-md bg-primary px-4 py-2.5 break-words whitespace-pre-wrap text-on-primary">{t.question}</p>
            <Reply turn={t} newest={i === turns.length - 1} again={ask} />
          </section>
        ))}</div> : <div className="m-auto flex flex-col items-center text-center">
          <Orb live mood={text.trim() ? "listening" : "idle"} className="size-24 sm:mt-6 sm:size-40" />
          <h1 className="mt-8 text-h2 text-balance">Ask OG about a road</h1>
          <p className="mt-2 max-w-lg text-balance text-muted">OG is the AI of Oligoli. It reads the public roadworks from all over Bangladesh, the rules for them and news reports.</p>
          <div className="mt-8 grid w-full max-w-2xl gap-2 text-left sm:grid-cols-2">{TRY.map(({ icon: Mark, text: q }) => <button key={q} type="button" onClick={() => ask(q)} className="flex min-h-16 items-center gap-3 rounded-lg border bg-surface p-3 text-left text-[0.9375rem] leading-5 font-medium transition-colors duration-150 hover:border-line-strong hover:bg-soft"><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-mint text-primary"><Mark size={20} /></span><span className="text-balance">{q}</span></button>)}</div>
          <button type="button" onClick={takeBack} inert={!earlier.length} className={cn("mt-4 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-[background-color,opacity] duration-200 hover:bg-soft pointer-coarse:min-h-11", !earlier.length && "opacity-0")}><ArrowCounterClockwise size={17} aria-hidden />Back to the last chat</button>
        </div>}
      </div>
      <form className="sticky bottom-0 -mx-4 bg-background px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); if (busy) running?.abort(); else ask(text); }}>
        <div className="flex items-end max-sm:flex-col max-sm:items-stretch">
        <div inert={!turns.length} className={cn("overflow-hidden transition-[width,height,opacity] duration-350 ease-out", turns.length ? "h-13 sm:h-14 sm:w-16" : "h-0 opacity-0 sm:h-14 sm:w-0")}>
          <button type="button" aria-label="New chat" title="New chat" onClick={fresh} className="flex h-11 items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium transition-colors duration-150 hover:bg-soft sm:size-14 sm:px-0 sm:text-primary"><NotePencil size={20} aria-hidden /><span className="sm:hidden">New chat</span></button>
        </div>
        <div className="flex min-w-0 flex-1 items-end gap-2 rounded-[1.75rem] border border-line-strong bg-surface p-1.5 pl-3 transition-colors focus-within:border-primary">
          <label htmlFor="ask" className="sr-only">Your question</label>
          <textarea id="ask" ref={box} rows={1} maxLength={300} value={text} placeholder={turns.length ? "When does it end?" : "Why is Mirpur Road blocked?"} aria-describedby="ask-hint" enterKeyHint="send"
            onChange={(e) => { setText(e.target.value); setHint(""); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }}
            className="scroll-thin field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-base outline-none placeholder:text-muted" />
          <button type="submit" aria-label={busy ? "Stop" : "Send"} className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary transition-[background-color,scale] duration-150 hover:bg-primary-hover active:scale-[0.97]">
            {[PaperPlaneRight, Stop].map((Mark, i) => <Mark key={i} size={20} weight="fill" aria-hidden className={cn("col-start-1 row-start-1 transition-[opacity,scale,filter] duration-350 ease-out", busy === Boolean(i) ? "scale-100 opacity-100 blur-none" : "scale-50 opacity-0 blur-[6px]")} />)}
          </button>
        </div>
        </div>
        <p id="ask-hint" role={hint ? "alert" : undefined} className={cn("mt-1.5 min-h-5 text-[0.8125rem] leading-5", hint ? "text-late" : "text-muted")}>{hint || "OG can be wrong, so each answer shows where it comes from."}</p>
      </form>
    </main>
  );
}
