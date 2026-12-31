"use client";
import type { Icon } from "@phosphor-icons/react";
import { fillOf, STAT_LABEL, type Stat } from "@/components/marks";
import { Tip } from "@/components/ui/tooltip";
import { addDays, daysBetween } from "@/lib/core/dates";
import type { NoWorkPeriod } from "@/lib/core/types";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { cn, showDay } from "@/lib/utils";

export type Bar = { id: string; name: string; icon?: Icon; start: string; end: string; stat: Stat };
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

/** One line for each roadwork on a line of months. Striped weeks are times without roadworks. */
export function Gantt({ bars, from, to, off = [], onPick, say }: { bars: Bar[]; from: string; to: string; off?: NoWorkPeriod[]; onPick?: (id: string) => void; /** What the tooltip says instead of the status. */ say?: (bar: Bar) => string | undefined }) {
  const total = daysBetween(from, to);
  const x = (day: string) => Math.max(0, Math.min(100, (daysBetween(from, day) / total) * 100));
  const months: string[] = [];
  for (let m = `${from.slice(0, 7)}-01`; m < to; m = `${addDays(m, 32).slice(0, 7)}-01`) months.push(m);
  if (months[1] && daysBetween(from, months[1]) < total / 9) months.shift();
  const step = months.length > 8 ? 2 : 1;
  const today = from < SAMPLE_TODAY && to > SAMPLE_TODAY;
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-y-1 sm:grid-cols-[minmax(8rem,13rem)_minmax(0,1fr)]">
      <span />
      <div aria-hidden className="relative h-7 text-[0.8125rem] text-muted">{months.map((m, i) => (i % step === 0 && x(m) < 93 ? <span key={m} className="absolute pl-1.5 whitespace-nowrap" style={{ left: `${x(m)}%` }}>{MONTH.format(new Date(`${m}T00:00:00Z`))}</span> : null))}</div>
      {bars.map((b, i) => {
        const [l, r, fill] = [x(b.start), x(addDays(b.end, 1)), fillOf(b.stat)];
        const words = `${b.name}: ${say?.(b) ?? STAT_LABEL[b.stat]}, ${showDay(b.start)} – ${showDay(b.end)}`;
        const look = cn("absolute inset-y-[5px] z-1 min-w-2 rounded-[9px]", b.stat === "approved" && "ring-1 ring-sage ring-inset", fill.className);
        const place = { left: `${l}%`, width: `${r - l}%`, transition: "left 0.5s var(--ease-out), width 0.5s var(--ease-out)", "--i": i, ...fill.style } as React.CSSProperties;
        const name = <>{b.icon ? <b.icon size={18} className="shrink-0 max-sm:hidden" /> : null}<span className="max-sm:line-clamp-2 sm:truncate">{b.name}</span></>;
        const row = "flex min-h-9 min-w-0 items-center gap-2 pr-3 text-left text-[0.8125rem] leading-[1.0625rem] font-medium sm:text-sm";
        return (
          <div key={b.id} className="contents">
            {onPick ? <button type="button" tabIndex={-1} aria-hidden onClick={() => onPick(b.id)} className={cn(row, "underline-offset-3 hover:underline")}>{name}</button> : <span className={row}>{name}</span>}
            <div className="relative h-9 rounded-[10px] bg-soft">
              {months.map((m) => (m > from ? <span key={m} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: `${x(m)}%` }} /> : null))}
              {off.map((o) => (o.from < to && o.to > from ? <span key={o.name} title={`${o.name}: no roadworks`} className="no-work absolute inset-y-0" style={{ left: `${x(o.from)}%`, width: `${x(addDays(o.to, 1)) - x(o.from)}%` }} /> : null))}
              {r > l ? <Tip text={words}>{onPick ? <button type="button" aria-label={words} onClick={() => onPick(b.id)} className={cn(look, "grow-x")} style={place} /> : <span role="img" aria-label={words} className={cn(look, "grow-x")} style={place} />}</Tip> : null}
              {today ? <span aria-hidden className="absolute -inset-y-0.5 z-2 w-0.5 bg-foreground" style={{ left: `${x(SAMPLE_TODAY)}%` }} /> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
