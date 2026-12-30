import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageTitle({ title, line, action }: { title: string; line: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div><h1 className="text-[clamp(1.5rem,1.2rem+1.2vw,2rem)] leading-tight font-semibold tracking-tight">{title}</h1><p className="mt-1 text-balance text-muted">{line}</p></div>
      {action}
    </header>
  );
}

/** The same box and header bar as the table. */
export function Section({ title, line, action, children, className }: { title: string; line?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-lg border bg-surface", className)}>
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-soft px-4 py-2.5">
        <div><h2 className="font-semibold">{title}</h2>{line ? <p className="text-[0.8125rem] text-balance text-muted">{line}</p> : null}</div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Rows({ items }: { items: { name: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y">
      {items.map((i) => <div key={i.name} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 py-2.5 text-sm"><dt className="text-muted">{i.name}</dt><dd className="font-medium tabular-nums">{i.value}</dd></div>)}
    </dl>
  );
}
