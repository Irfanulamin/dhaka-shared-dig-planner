"use client";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useState } from "react";
import { DayPicker, type Matcher } from "react-day-picker";
import { cn } from "@/lib/utils";

/** Days are kept as YYYY-MM-DD. The calendar works with dates of this device, so both ways go through the same three numbers. */
const toDate = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y!, m! - 1, d); };
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

type Props = {
  from: string; to: string; onDay: (iso: string) => void; today: string; min?: string;
  /** One day only, or the first and the last day. */ range?: boolean;
  /** Days that get a line below them, to compare with. */ marks?: { from: string; to: string };
};

/** The calendar of shadcn (react-day-picker) in our colors. One month at a time. It is as tall for every month, so nothing below it moves. */
export default function Calendar({ from, to, onDay, today, min, range, marks }: Props) {
  const [hover, setHover] = useState("");
  // In the last week of a month nearly everything ahead is in the next one, so the calendar starts there.
  const [first] = useState(() => { const day = toDate(from || marks?.from || min || today); return !from && !marks?.from && day.getDate() > 24 ? new Date(day.getFullYear(), day.getMonth() + 1, 1) : day; });
  // Before the last day is chosen, the range follows the pointer.
  const end = to || (from && hover > from ? hover : "");
  const chosen: Record<string, Matcher> = !from ? {} : range ? { first: toDate(from), last: toDate(end || from), ...(end ? { inside: { after: toDate(from), before: toDate(end) } } : {}) } : { first: toDate(from), last: toDate(from) };
  return (
    <DayPicker
      weekStartsOn={0} fixedWeeks today={toDate(today)} defaultMonth={first}
      startMonth={min ? toDate(min) : undefined} disabled={min ? { before: toDate(min) } : undefined}
      onDayClick={(day, state) => { if (!state.disabled) onDay(toIso(day)); }} onDayMouseEnter={(day) => setHover(toIso(day))} onDayMouseLeave={() => setHover("")}
      modifiers={{ ...chosen, ...(marks?.from && marks.to ? { marked: { from: toDate(marks.from), to: toDate(marks.to) } } : {}) }}
      modifiersClassNames={{
        first: "rounded-l-full bg-tint [&>button]:bg-primary [&>button]:text-on-primary [&>button]:hover:bg-primary",
        last: "rounded-r-full bg-tint [&>button]:bg-primary [&>button]:text-on-primary [&>button]:hover:bg-primary",
        inside: "bg-tint first:rounded-l-full last:rounded-r-full",
        marked: "after:pointer-events-none after:absolute after:inset-x-2.5 after:bottom-1 after:h-0.5 after:rounded-full after:bg-brand",
      }}
      components={{ Chevron: ({ orientation }) => (orientation === "left" ? <CaretLeft size={16} weight="bold" /> : <CaretRight size={16} weight="bold" />) }}
      classNames={{
        root: "w-fit", months: "relative flex gap-7", month: "grid gap-1", month_caption: "flex h-10 items-center justify-center text-[0.9375rem] font-semibold",
        nav: "absolute inset-x-0 top-0 z-1 flex justify-between pointer-events-none [&>button]:pointer-events-auto",
        button_previous: "grid size-10 place-items-center rounded-full transition-colors duration-150 hover:bg-soft aria-disabled:opacity-30", button_next: "grid size-10 place-items-center rounded-full transition-colors duration-150 hover:bg-soft aria-disabled:opacity-30",
        month_grid: "border-collapse", weekday: "h-8 w-10 p-0 text-[0.8125rem] font-normal text-muted pointer-coarse:w-11", day: "relative size-10 p-0 text-center pointer-coarse:size-11",
        day_button: "grid size-full place-items-center rounded-full text-sm tabular-nums transition-colors duration-150 hover:bg-line/70 focus-visible:outline-2 focus-visible:outline-primary-hover",
        today: "font-semibold [&>button]:ring-1 [&>button]:ring-line-strong [&>button]:ring-inset", disabled: "[&>button]:pointer-events-none [&>button]:font-normal [&>button]:text-muted/50 [&>button]:ring-0", hidden: "invisible",
      }}
      className={cn("select-none")}
    />
  );
}
