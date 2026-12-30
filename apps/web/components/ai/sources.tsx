"use client";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

export type Source = { mark: string; kind: "fact" | "dig" | "rule" | "report" | "case"; title: string; heading?: string; text: string; publisher?: string; url?: string | null; published?: string | null; dig_id?: string; is_simulated?: boolean };
export type AiAnswer<T> = { id: string; model: string; used_fallback: boolean; answer: T; sources: Source[]; human_decision: string | null };

/** The numbers after a sentence. Pointing at one lights up the exact passage it stands on. */
export function useSources(sources: Source[]) {
  const [lit, setLit] = useState<string | null>(null);
  const id = useId();
  const cite = (marks: string[]) => marks.map((m) => {
    const n = sources.findIndex((s) => s.mark === m) + 1;
    return n ? (
      <button key={m} type="button" aria-label={`Source ${n}`} onPointerEnter={() => setLit(m)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(m)} onBlur={() => setLit(null)}
        onClick={() => { setLit(m); document.getElementById(`${id}${m}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}
        className={cn("relative ml-1 inline-grid h-5 min-w-5 place-items-center rounded-sm border px-1 align-[0.1em] text-xs font-medium tabular-nums transition-colors after:absolute after:-inset-2", lit === m ? "border-primary bg-highlight" : "bg-soft")}>{n}</button>
    ) : null;
  });
  const list = sources.length ? (
    <ol className="divide-y rounded-lg border text-sm">{sources.map((s, i) => (
      <li key={s.mark} id={`${id}${s.mark}`} className={cn("grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2 p-3 transition-colors duration-200", lit === s.mark && "bg-highlight")}>
        <span className="font-medium tabular-nums">{i + 1}</span>
        <div className="min-w-0"><p className="text-pretty">{s.text}</p>
          <p className="mt-1 text-xs text-muted">{s.kind === "fact" ? "Worked out by the planner" : s.kind === "dig" ? "A public dig in the planner" : s.kind === "case" ? "Invented case note" : s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">{s.publisher}, {s.published}<ArrowSquareOut size={12} /></a> : s.publisher}</p></div>
      </li>
    ))}</ol>
  ) : null;
  return { cite, list };
}
