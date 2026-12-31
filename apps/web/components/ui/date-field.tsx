"use client";
import { CalendarBlank, CaretDown } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { Popover } from "radix-ui";
import { useId, useState, type Ref } from "react";
import { durationDays } from "@/lib/core/dates";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { cn, showDateShort, showDay } from "@/lib/utils";
import { Button } from "./button";
import { Frame } from "./field";

// It loads when somebody opens a date. Its room is there from the start.
const Calendar = dynamic(() => import("./calendar"), { ssr: false, loading: () => <div className="h-[19.5rem] w-70 animate-pulse rounded-lg bg-soft pointer-coarse:h-[21rem] pointer-coarse:w-77" /> });

type Shared = { label: string; placeholder: string; hint?: string; error?: string; min?: string; onClose?: () => void; ref?: Ref<HTMLButtonElement> };
type Range = Shared & { from: string; to: string; onChange: (from: string, to: string) => void; marks?: { from: string; to: string }; /** What the line below the marked days means. */ marksName?: string; /** In a list the name stands beside it already. */ bare?: boolean };

/** The year stands once. Only a range longer than a year needs it twice. */
const span = (from: string, to: string) => from === to ? showDateShort(from) : `${durationDays(from, to) < 365 ? showDay(from) : showDateShort(from)} to ${showDateShort(to)}`;

/** The first and the last day in one field. The first press sets the first day, the second one the last day. A third press starts again. */
export function RangeField({ label, placeholder, hint, error, min, from, to, onChange, onClose, marks, marksName, bare, ref }: Range) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const pick = (day: string) => (!from || to || day < from ? onChange(day, "") : onChange(from, day));
  const days = from && to ? durationDays(from, to) : 0;
  const field = (
      <Popover.Root open={open} onOpenChange={(on) => { setOpen(on); if (!on) onClose?.(); }}>
        <Trigger id={id} ref={ref} error={error} label={bare ? label : undefined} filled={Boolean(from)}>{from && to ? span(from, to) : from ? `${showDateShort(from)} to ...` : placeholder}</Trigger>
        <Box label={label}>
          <Calendar range from={from} to={to} onDay={pick} today={SAMPLE_TODAY} min={min} marks={marks} />
          <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-2 border-t pt-3">
            <p aria-live="polite" className="text-sm text-muted tabular-nums">{!from ? "Choose the first day" : !to ? "Now choose the last day" : marks?.from && marks.to && marksName ? <><span aria-hidden className="mr-1.5 inline-block h-0.5 w-4 rounded-full bg-brand align-middle" />{marksName}</> : `${days} ${days === 1 ? "day" : "days"}`}</p>
            <div className="ml-auto flex gap-2"><Button size="sm" kind="ghost" disabled={!from} onClick={() => onChange("", "")}>Clear</Button><Popover.Close asChild><Button size="sm" kind="primary" disabled={Boolean(from) && !to}>Done</Button></Popover.Close></div>
          </div>
        </Box>
      </Popover.Root>
  );
  return bare ? field : <Frame id={id} label={label} hint={hint} error={error}>{field}</Frame>;
}

/** One day. Choosing it closes the calendar. */
export function DateField({ label, placeholder, hint, error, min, value, onChange, onClose, ref }: Shared & { value: string; onChange: (day: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <Popover.Root open={open} onOpenChange={(on) => { setOpen(on); if (!on) onClose?.(); }}>
        <Trigger id={id} ref={ref} error={error} filled={Boolean(value)}>{value ? showDateShort(value) : placeholder}</Trigger>
        <Box label={label}><Calendar from={value} to={value} onDay={(day) => { onChange(day); setOpen(false); }} today={SAMPLE_TODAY} min={min} /></Box>
      </Popover.Root>
    </Frame>
  );
}

const Trigger = ({ id, error, label, filled, children, ref }: { id: string; error?: string; label?: string; filled: boolean; children: React.ReactNode; ref?: Ref<HTMLButtonElement> }) => (
  <Popover.Trigger ref={ref} id={id} aria-label={label} aria-invalid={Boolean(error)} aria-describedby={`${id}-line`}
    className={cn("flex h-11 w-full min-w-0 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-left text-base tabular-nums transition-colors duration-150 hover:bg-soft/50 aria-invalid:border-late aria-invalid:ring-3 aria-invalid:ring-late/15 data-[state=open]:border-primary-hover desk:h-12", !filled && "text-muted")}>
    <CalendarBlank size={18} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{children}</span><CaretDown size={14} className="shrink-0 text-muted" />
  </Popover.Trigger>
);
const Box = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Popover.Portal><Popover.Content aria-label={label} align="start" sideOffset={6} collisionPadding={8}
    className="desk grow scroll-thin z-60 max-h-(--radix-popover-content-available-height) origin-(--radix-popover-content-transform-origin) overflow-y-auto rounded-[1.25rem] border bg-surface p-4 shadow-float outline-none">{children}</Popover.Content></Popover.Portal>
);
