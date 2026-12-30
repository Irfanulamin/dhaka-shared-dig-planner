"use client";
import { useRef, useState } from "react";
import { showDate } from "@/lib/utils";

export type Day = { date: string; value: number; late: number };

/** One bar per day. Bars near the pointer swell, and the line above says what happened that day. */
export function DayBars({ days, today }: { days: Day[]; today: string }) {
  const root = useRef<HTMLDivElement>(null);
  const start = days.findIndex((d) => d.date === today);
  const [at, setAt] = useState(start);
  const [near, setNear] = useState(false);
  const top = Math.max(1, ...days.map((d) => d.value));
  const day = days[at]!;
  const pick = (x: number) => {
    const box = root.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(days.length - 1, Math.floor(((x - box.left) / box.width) * days.length))));
    setNear(true);
  };
  return (
    <div>
      <p className="mb-3 flex flex-wrap items-baseline gap-x-3 tabular-nums"><span className="text-2xl font-semibold">{day.value} open</span><span className="text-sm text-muted">{day.date === today ? "Today" : showDate(day.date)}{day.late ? `, ${day.late} of them late` : ""}</span></p>
      <div ref={root} role="slider" tabIndex={0} aria-label="Open digs per day" aria-valuemin={0} aria-valuemax={days.length - 1} aria-valuenow={at} aria-valuetext={`${showDate(day.date)}: ${day.value} open`}
        onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => { setAt(start); setNear(false); }}
        onKeyDown={(e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); setNear(true); setAt((i) => Math.max(0, Math.min(days.length - 1, i + step))); } }}
        className="flex h-36 touch-pan-y items-end">
        {days.map((d, i) => {
          const swell = near ? Math.max(0, 1 - Math.abs(i - at) / 4) : 0;
          return (
            <span key={d.date} className="flex h-full min-w-0 flex-1 items-end px-px">
              <span className="relative w-full origin-bottom overflow-hidden rounded-xs bg-foreground transition-[scale,opacity] duration-200 ease-out"
                style={{ height: `${Math.max(2, (d.value / top) * 84)}%`, scale: `1 ${1 + swell * 0.16}`, opacity: d.date === today || swell > 0.9 ? 1 : 0.32 + swell * 0.5 }}>
                <span className="absolute inset-x-0 bottom-0 bg-late" style={{ height: `${d.value ? (d.late / d.value) * 100 : 0}%` }} />
              </span>
            </span>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted tabular-nums"><span>{showDate(days[0]!.date)}</span><span>{showDate(days.at(-1)!.date)}</span></div>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted"><span className="size-2.5 rounded-xs bg-late" />Red part: past its end date</p>
    </div>
  );
}
