"use client";
import { ArrowSquareOut, Barricade, Calculator, Newspaper, Notebook, Scales, type Icon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

export type Source = { mark: string; kind: "fact" | "roadwork" | "rule" | "report" | "case"; title: string; heading?: string; text: string; publisher?: string; url?: string | null; published?: string | null; roadwork_id?: string; is_simulated?: boolean };
export type AiAnswer<T> = { id: string; model: string; used_fallback: boolean; answer: T; sources: Source[]; human_decision: string | null };

const KIND_ICON: Record<Source["kind"], Icon> = { fact: Calculator, roadwork: Barricade, rule: Scales, report: Newspaper, case: Notebook };

/** The numbers after a sentence. Pointing at one lights up the exact passage it stands on. */
export function useSources(sources: Source[]) {
  const [lit, setLit] = useState<string | null>(null);
  const id = useId();
  const cite = (marks: string[]) => marks.map((m) => {
    const n = sources.findIndex((s) => s.mark === m) + 1;
    return n ? (
      <button key={m} type="button" aria-label={`Source ${n}`} onPointerEnter={() => setLit(m)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(m)} onBlur={() => setLit(null)}
        onClick={() => { setLit(m); document.getElementById(`${id}${m}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}
        className={cn("relative ml-1 inline-grid h-5 min-w-5 place-items-center rounded-sm border px-1 align-[0.1em] text-xs font-medium tabular-nums transition-colors after:absolute after:-inset-2", lit === m ? "border-primary bg-primary text-on-primary" : "bg-soft")}>{n}</button>
    ) : null;
  });
  const list = sources.length ? (
    // The rows lie inside the box with their own corners, 20 px outside minus 6 px of space, so the lit one is always round.
    <ol className="grid gap-0.5 rounded-lg border bg-surface p-1.5 text-sm">{sources.map((s, i) => { const Mark = KIND_ICON[s.kind]; return (
      <li key={s.mark} id={`${id}${s.mark}`} className={cn("grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 rounded-[0.875rem] p-2.5 transition-colors duration-200", lit === s.mark && "bg-mint")}>
        <span className={cn("relative grid size-9 place-items-center rounded-full transition-colors duration-200", lit === s.mark ? "bg-primary text-on-primary" : "bg-mint text-primary")}><Mark size={18} aria-hidden /><span className="absolute -top-1 -right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full border bg-surface px-1 text-[0.6875rem] font-semibold text-foreground tabular-nums">{i + 1}</span></span>
        <div className="min-w-0"><p className="text-pretty">{s.text}</p>
          <p className="mt-1 text-xs text-muted">{s.kind === "fact" ? "Worked out by the planner" : s.kind === "roadwork" ? "A public roadwork in the planner" : s.kind === "case" ? "Invented case note" : s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">{s.publisher}, {s.published}<ArrowSquareOut size={12} /></a> : s.publisher}</p></div>
      </li>
    ); })}</ol>
  ) : null;
  return { cite, list };
}
