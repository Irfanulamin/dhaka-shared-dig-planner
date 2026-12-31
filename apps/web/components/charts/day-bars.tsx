"use client";
import { useRef, useState } from "react";
import { showDate, showDay } from "@/lib/utils";

export type Day = { date: string; value: number; late: number };

/** One bar per day. Bars near the pointer swell, and the line above says what happened that day. */
export function DayBars({ days, today }: { days: Day[]; today: string }) {
  const root = useRef<HTMLDivElement>(null);
  const now = days.findIndex((d) => d.date === today);
  const [at, setAt] = useState(now);
  const [near, setNear] = useState(false);
  const top = Math.max(4, ...days.map((d) => d.value));
  const day = days[at]!;
  const pick = (x: number) => {
    const box = root.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(days.length - 1, Math.floor(((x - box.left) / box.width) * days.length))));
    setNear(true);
  };
  return (
    <div className="mt-auto">
      <p className="mb-3 flex min-h-10 flex-wrap items-baseline gap-x-4 tabular-nums" aria-live="polite">
        <span className="min-w-12 text-[2.125rem] leading-10 font-medium tracking-[-0.025em]">{day.value}</span><span className="text-sm text-muted">{at === now ? "open today, " : "open on "}{showDate(day.date)}</span>
        {day.late ? <span className="inline-flex items-center gap-1.5 text-sm font-medium text-late"><span aria-hidden className="size-3 rounded-[4px] bg-late" />{day.late} past the end date</span> : null}
      </p>
      <div ref={root} role="slider" tabIndex={0} aria-label="Day" aria-valuemin={0} aria-valuemax={days.length - 1} aria-valuenow={at} aria-valuetext={`${showDate(day.date)}: ${day.value} open, ${day.late} late`}
        onKeyDown={(e) => { const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (step) { e.preventDefault(); setAt((i) => Math.max(0, Math.min(days.length - 1, i + step))); } }} onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={(e) => { setNear(false); if (e.pointerType === "mouse") setAt(now); }} className="flex h-40 cursor-ew-resize touch-pan-y items-end border-b">
        {days.map((d, i) => {
          const swell = near ? Math.max(0, 1 - Math.abs(i - at) / 4) : 0;
          return (
            <span key={d.date} className="relative flex h-full min-w-0 flex-1 items-end px-px">
              {i === at ? <span className="absolute inset-0 rounded-[5px] bg-page" /> : null}
              <span className="relative flex w-full origin-bottom flex-col gap-0.5 transition-[scale] duration-200 ease-out" style={{ height: `${(d.value / top) * 86}%`, scale: `1 ${1 + swell * 0.12}` }}>
                <span className="grow-y min-h-0 w-full flex-1 rounded-t-[4px] rounded-b-[2px]" style={{ background: i === at ? "var(--primary)" : i > now ? "var(--sage)" : "var(--brand)", "--i": i } as React.CSSProperties} />
                {d.late ? <span className="grow-y w-full shrink-0 rounded-[2px] bg-late" style={{ height: `${(d.late / d.value) * 100}%`, "--i": i } as React.CSSProperties} /> : null}
              </span>
            </span>
          );
        })}
      </div>
      <div className="relative mt-2 h-5 text-[0.8125rem] text-muted tabular-nums"><span className="absolute left-0">{showDay(days[0]!.date)}</span><span className="absolute -translate-x-1/2 font-medium text-foreground" style={{ left: `${((now + 0.5) / days.length) * 100}%` }}>Today</span><span className="absolute right-0">{showDay(days.at(-1)!.date)}</span></div>
    </div>
  );
}
