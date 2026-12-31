import { ArrowUpRight, CheckCircle, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Tip } from "@/components/ui/tooltip";
import { cn, showDate, stampOf } from "@/lib/utils";
import { Seen } from "./seen";

export function PageTitle({ title, line, action, mark }: { title: string; line: string; action?: ReactNode; /** A logo in front of the name. */ mark?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col items-start justify-between gap-x-10 gap-y-5 lg:flex-row lg:items-end">
      <div className={cn("max-w-2xl", mark && "flex items-center gap-4")}>{mark}<div className="min-w-0"><h1 className="text-[clamp(1.875rem,1.35rem+1.5vw,2.75rem)] leading-[1.1] font-semibold tracking-[-0.02em]">{title}</h1><p className="mt-2 text-base leading-6 text-pretty text-muted">{line}</p></div></div>
      {action}
    </header>
  );
}

export const Grid = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-12", className)}>{children}</div>;
const SPAN = { 4: "lg:col-span-4", 5: "lg:col-span-5", 6: "lg:col-span-6", 7: "lg:col-span-7", 8: "lg:col-span-8", 12: "lg:col-span-12" };
export type Span = keyof typeof SPAN;

/** Every block of a desk: one white card, or one dark green one for the number that matters most. */
export function Section({ title, line, action, children, className, span = 12, dark }: { title?: string; line?: string; action?: ReactNode; children: ReactNode; className?: string; span?: Span; dark?: boolean }) {
  return (
    <Seen className={cn("relative flex min-w-0 flex-col rounded-[1.5rem] p-4 md:p-5", dark ? "bg-primary text-on-primary" : "bg-surface", SPAN[span], className)}>
      {title ? (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2.5">
          <div className="min-w-0 flex-1 basis-44"><h2 className="text-[1.0625rem] leading-6 font-semibold tracking-[-0.0125em]">{title}</h2>{line ? <p className={cn("mt-0.5 text-sm text-pretty", dark ? "text-sage" : "text-muted")}>{line}</p> : null}</div>
          {action}
        </header>
      ) : null}
      {children}
    </Seen>
  );
}

const go = "grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-200";
/** The round arrow in the corner of a card. */
export const GoLink = ({ href, label, dark }: { href: string; label: string; dark?: boolean }) => (
  <Tip text={label}><Link href={href} aria-label={label} className={cn(go, "pointer-coarse:size-11 hover:bg-brand hover:text-on-brand", dark ? "bg-on-primary/12" : "bg-soft")}><ArrowUpRight size={16} /></Link></Tip>
);

/** At most three beside a title. Each one opens its list. */
export const Kpis = ({ items }: { items: { name: string; value: number; href: string; bad?: boolean }[] }) => (
  <div className="grid w-full grid-cols-3 gap-2 md:gap-3 lg:w-auto lg:min-w-[30rem] xl:min-w-[35rem]">
    {items.map((k) => (
      <Link key={k.name} href={k.href} className="group relative rounded-[1.25rem] bg-surface p-3 transition-colors duration-200 hover:bg-mint sm:px-4 sm:py-3.5">
        <span className="block text-[0.8125rem] leading-[1.125rem] text-muted max-sm:min-h-9 sm:pr-9 sm:text-sm">{k.name}</span>
        <span className={cn("mt-1 block text-[1.75rem] leading-8 font-medium tracking-[-0.025em] tabular-nums sm:mt-2.5 sm:text-[2.125rem] sm:leading-9", k.bad && k.value > 0 && "text-late")}>{k.value}</span>
        <span aria-hidden className={cn(go, "absolute top-2.5 right-2.5 size-8 bg-soft group-hover:bg-brand max-sm:hidden")}><ArrowUpRight size={15} /></span>
      </Link>
    ))}
  </div>
);

export const Round = ({ icon: Mark, className }: { icon: Icon; className?: string }) => <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-mint text-primary", className)}><Mark size={20} /></span>;

/** One line of a list: a round icon, two lines of words, and what stands at the end. */
export function ListRow({ icon, title, line, end, href, onClick, wrap }: { icon: Icon; title: ReactNode; line?: ReactNode; end?: ReactNode; href?: string; onClick?: () => void; wrap?: boolean }) {
  const press = Boolean(href || onClick);
  const inside = (
    <>
      <Round icon={icon} />
      <span className="min-w-0 flex-1"><span className={cn("block font-medium", wrap ? "text-pretty" : "truncate")}>{title}</span>{line ? <span className={cn("block text-sm text-muted tabular-nums", wrap ? "text-pretty" : "truncate")}>{line}</span> : null}</span>
      {end ?? (press ? <span aria-hidden className={cn(go, "bg-soft group-hover:bg-brand")}><ArrowUpRight size={16} /></span> : null)}
    </>
  );
  const look = "group flex min-h-15 w-full items-center gap-3 rounded-2xl p-2 text-left";
  if (href) return <Link href={href} className={cn(look, "transition-colors duration-150 hover:bg-soft")}>{inside}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cn(look, "transition-colors duration-150 hover:bg-soft")}>{inside}</button>;
  return <div className={look}>{inside}</div>;
}
/** The rows reach a little out of the card, so their icons line up with its title. */
export const List = ({ children, className }: { children: ReactNode; className?: string }) => <ul className={cn("-mx-2 grid grid-cols-1 gap-1", className)}>{children}</ul>;

export const Empty = ({ children, done }: { children: ReactNode; done?: boolean }) => (
  <div className="grid min-h-32 flex-1 place-content-center justify-items-center gap-3 p-4 text-center text-balance text-muted">{done ? <CheckCircle size={28} weight="fill" className="text-finished" /> : null}{children}</div>
);

const NOTE = { plain: "bg-soft", good: "bg-mint", bad: "bg-bad", warn: "bg-warn" };
/** Something the reader has to know, with one icon in front. */
export const Note = ({ icon: Mark, tone = "plain", title, children }: { icon: Icon; tone?: keyof typeof NOTE; title?: string; children?: ReactNode }) => (
  <div className={cn("grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3 rounded-2xl p-3.5", NOTE[tone])}>
    <Mark size={20} className={cn("mt-px", tone === "bad" && "text-late")} />
    <div>{title ? <p className="font-semibold">{title}</p> : null}{children ? <div className={cn("text-sm text-pretty", title && "mt-0.5 text-muted")}>{children}</div> : null}</div>
  </div>
);

export const Tag = ({ children, tone = "tint" }: { children: ReactNode; tone?: "tint" | "page" | "warn" }) => <span className={cn("inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium whitespace-nowrap", { tint: "bg-tint", page: "bg-page", warn: "bg-warn" }[tone])}>{children}</span>;

export function Rows({ items, dark }: { items: { name: string; value: ReactNode }[]; dark?: boolean }) {
  return (
    <dl className={cn("divide-y", dark && "divide-on-primary/16")}>
      {items.map((i) => <div key={i.name} className="grid grid-cols-[minmax(7rem,38%)_minmax(0,1fr)] gap-3 py-2.5"><dt className={dark ? "text-sage" : "text-muted"}>{i.name}</dt><dd className="font-medium tabular-nums">{i.value}</dd></div>)}
    </dl>
  );
}

/** When something happened: the day in bold, and the time small below it. The same in every table and list. */
export function Stamp({ at, className }: { at: string; className?: string }) {
  const { day, time } = stampOf(at);
  return <time className={cn("block text-sm leading-5 whitespace-nowrap tabular-nums", className)}><span className="block font-medium">{day}</span><span className="block text-xs text-muted">{time}</span></time>;
}
/** From one day to another, in the same two lines. */
export const Days = ({ from, to }: { from: string; to: string }) => <span className="block text-sm leading-5 whitespace-nowrap tabular-nums"><span className="block font-medium">{showDate(from)}</span><span className="block text-xs text-muted">to {showDate(to)}</span></span>;
