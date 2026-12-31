import type { Icon } from "@phosphor-icons/react";
import { ArrowDown, ArrowRight } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The color of a box says who does the work. The same four in every diagram. */
const BY = {
  person: { name: "A person", look: "bg-primary text-on-primary", line: "text-sage" },
  code: { name: "Our code", look: "bg-tint", line: "text-foreground/75" },
  ai: { name: "An AI model", look: "border border-dashed border-line-strong bg-surface", line: "text-muted" },
  service: { name: "A service we use", look: "border bg-surface", line: "text-muted" },
};
export type By = keyof typeof BY;

export function Box({ by, icon: Mark, title, line, className }: { by: By; icon?: Icon; title: string; line?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 gap-2.5 rounded-xl px-3.5 py-3", BY[by].look, className)}>
      {Mark ? <Mark size={20} className="mt-px shrink-0" aria-hidden /> : null}
      <div className="min-w-0"><p className="leading-5 font-medium text-balance">{title}</p>{line ? <p className={cn("mt-1 text-[0.8125rem] leading-[1.125rem] text-pretty", BY[by].line)}>{line}</p> : null}</div>
    </div>
  );
}

/** An arrow to the next box. `side` points right on a computer and down on a phone. */
export function Arrow({ text, side, className }: { text?: string; side?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-1.5 text-[0.8125rem] leading-4 text-muted", side ? "py-1.5 lg:flex-col-reverse lg:px-1.5 lg:py-0 lg:text-center" : "py-2", className)}>
      <ArrowDown size={16} className={cn("shrink-0", side && "lg:hidden")} aria-hidden />
      {side ? <ArrowRight size={16} className="shrink-0 max-lg:hidden" aria-hidden /> : null}
      {text ? <span>{text}</span> : null}
    </div>
  );
}

/** The frame around a diagram, with what it shows and what its colors mean. */
export function Diagram({ label, who, children }: { label: string; who: By[]; children: ReactNode }) {
  return (
    <figure className="rounded-[1.5rem] bg-soft p-4 md:p-6">
      <figcaption className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        <span className="font-medium">{label}</span>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8125rem]">{who.map((b) => <li key={b} className="flex items-center gap-1.5"><span aria-hidden className={cn("size-3.5 rounded-[4px]", BY[b].look)} />{BY[b].name}</li>)}</ul>
      </figcaption>
      {children}
    </figure>
  );
}
