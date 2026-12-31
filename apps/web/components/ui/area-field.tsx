"use client";
import { Check, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CITIES, CITY_KEYS, DISTRICTS, DIVISION_KEYS, DIVISIONS, type City } from "@/lib/places";
import { cn } from "@/lib/utils";

type Row = { key: string; label: string; cities: readonly City[]; whole?: boolean };
const COUNTRY: Row = { key: "all", label: "All of Bangladesh", cities: CITY_KEYS, whole: true };
const ROWS: Row[] = DIVISION_KEYS.flatMap((d) => [{ key: `${d}-division`, label: `${DIVISIONS[d].name} Division`, cities: DISTRICTS[d], whole: true }, ...DISTRICTS[d].map((c): Row => ({ key: c, label: CITIES[c].name, cities: [c] }))]);

/** More places than this become a number. The list below shows them all with a tick. */
const FIT = 2;
/** What is chosen, in as few chips as possible: the country, whole divisions, then single districts. */
const chipsOf = (value: City[]): Row[] => {
  if (value.length === CITY_KEYS.length) return [COUNTRY];
  const whole = ROWS.filter((r) => r.whole && r.cities.every((c) => value.includes(c)));
  return [...whole, ...ROWS.filter((r) => !r.whole && value.includes(r.cities[0]!) && !whole.some((w) => w.cities.includes(r.cities[0]!)))];
};

/** One field for places. Type a few letters or open the list. The chosen ones stand in the field, in one row that scrolls, so the form never grows. */
export function AreaField({ label, value, onChange, single, error, hint, disabled }: { label: string; value: City[]; onChange: (cities: City[]) => void; /** Exactly one district. */ single?: boolean; error?: string; hint?: string; disabled?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [up, setUp] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const word = q.trim().toLowerCase();
  const rows = useMemo(() => (single ? ROWS.filter((r) => !r.whole) : [COUNTRY, ...ROWS]).filter((r) => r.label.toLowerCase().includes(word)), [single, word]);
  const chips = chipsOf(value);
  const has = (r: Row) => r.cities.every((c) => value.includes(c));
  const pick = (r?: Row) => {
    if (!r) return;
    if (single) { onChange([...r.cities]); setOpen(false); }
    else onChange(has(r) ? value.filter((c) => !r.cities.includes(c)) : CITY_KEYS.filter((c) => value.includes(c) || r.cities.includes(c)));
    setQ("");
    if (word) setAt(0);
  };
  const focus = () => input.current?.focus({ preventScroll: true });
  const go = (n: number) => { const to = Math.max(0, Math.min(rows.length - 1, n)); setAt(to); const box = list.current, row = box?.children[to] as HTMLElement | undefined; if (box && row) box.scrollTop = Math.max(row.offsetTop + row.offsetHeight + 6 - box.clientHeight, Math.min(box.scrollTop, row.offsetTop - 6)); };
  /** Opens below the field, or above it when the window or the sheet ends too soon. */
  const show = () => {
    const field = input.current?.closest("[data-field]"), r = field?.getBoundingClientRect();
    let end = innerHeight, start = 0;
    for (let el = field?.parentElement; el && el !== document.body; el = el.parentElement) if (/auto|scroll/.test(getComputedStyle(el).overflowY)) { const s = el.getBoundingClientRect(); end = Math.min(end, s.bottom); start = Math.max(start, s.top); break; }
    if (r && !open) setUp(end - r.bottom < 310 && r.top - start > end - r.bottom);
    setOpen(true);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (open) go(at + (e.key === "ArrowDown" ? 1 : -1)); else show(); }
    else if (e.key === "Enter") { e.preventDefault(); if (open) pick(rows[at]); else show(); }
    else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
    else if (e.key === "Backspace" && !q && chips.length) { const last = chips.at(-1)!; onChange(value.filter((c) => !last.cities.includes(c))); }
  };
  return (
    <div className="min-w-0" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setQ(""); } }}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative" data-field>
      <div onMouseDown={(e) => { if (disabled || (e.target as HTMLElement).closest("button")) return; if (e.target !== input.current) e.preventDefault(); focus(); show(); }}
        className={cn("flex h-11 cursor-text items-center gap-2 rounded-md border border-line-strong bg-surface pr-1.5 pl-1.5 transition-colors duration-150 focus-within:border-primary desk:h-12", error && "border-late ring-3 ring-late/15", disabled && "pointer-events-none opacity-60")}>
        <div className="flex w-0 min-w-0 flex-1 items-center gap-1.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
          {chips.slice(0, chips.length > FIT ? FIT : undefined).map((c) => (
            <span key={c.key} className="flex h-8 shrink-0 animate-[fade-in_0.25s_var(--ease-out)] items-center gap-1 rounded-sm bg-tint pr-1 pl-2.5 text-sm font-medium whitespace-nowrap">{c.label}
              <button type="button" aria-label={`Remove ${c.label}`} onClick={() => { onChange(value.filter((x) => !c.cities.includes(x))); focus(); }} className="grid size-6 place-items-center rounded-full transition-colors duration-150 hover:bg-primary/12"><X size={13} weight="bold" /></button>
            </span>
          ))}
          {chips.length > FIT ? <span className="shrink-0 px-1 text-sm font-medium whitespace-nowrap tabular-nums">+{chips.length - FIT}<span className="sr-only"> more places</span></span> : null}
          <input ref={input} id={id} role="combobox" autoComplete="off" disabled={disabled} aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open && rows[at] ? `${id}-${rows[at].key}` : undefined} aria-invalid={Boolean(error)} aria-describedby={`${id}-line`}
            value={q} placeholder={chips.length ? (single ? "" : "Add more") : single ? "Search a district" : "Search a division or district"} onChange={(e) => { setQ(e.target.value); setAt(0); show(); }} onKeyDown={key}
            className="h-9 min-w-20 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted" />
        </div>
        <span className="relative grid size-8 shrink-0 place-items-center">
          <MagnifyingGlass size={17} aria-hidden className={cn("text-muted transition-opacity duration-150", chips.length && "opacity-0")} />
          <button type="button" aria-label="Clear all places" title="Clear all places" inert={!chips.length} onClick={() => { onChange([]); setQ(""); focus(); }} className={cn("absolute inset-0 grid place-items-center rounded-full text-muted pointer-coarse:before:absolute pointer-coarse:before:-inset-1.5 transition-[background-color,color,opacity] duration-150 hover:bg-soft hover:text-foreground", !chips.length && "opacity-0")}><X size={16} weight="bold" /></button>
        </span>
      </div>
      <div inert={!open} className={cn("absolute inset-x-0 z-30 overflow-hidden", up ? "bottom-full mb-1 origin-bottom" : "top-full mt-1 origin-top", "rounded-md border bg-surface shadow-float transition-[opacity,scale,visibility] ease-out", open ? "scale-100 opacity-100 duration-180" : "invisible scale-[0.97] opacity-0 duration-120")} data-picks={open || undefined}>
        <ul ref={list} id={`${id}-list`} role="listbox" aria-multiselectable={!single} aria-label={label} onMouseDown={(e) => e.preventDefault()} className="scroll-thin relative max-h-72 overflow-y-auto overscroll-y-contain p-1.5">
          {rows.map((r, i) => {
            const on = has(r);
            return (
              <li key={r.key} id={`${id}-${r.key}`} role="option" aria-selected={on} onPointerMove={() => { if (at !== i) setAt(i); }} onClick={() => pick(r)}
                className={cn("flex h-10 cursor-pointer items-center justify-between gap-3 rounded-sm px-2.5 text-[0.9375rem] select-none pointer-coarse:h-11", r.whole ? "font-medium" : !single && !word && "pl-6", i === at && "bg-soft")}>
                <span className="truncate">{r.label}</span><Check size={16} weight="bold" aria-hidden className={cn("shrink-0 text-primary transition-opacity duration-150", !on && "opacity-0")} />
              </li>
            );
          })}
          {rows.length ? null : <li role="presentation" className="px-2.5 py-3 text-sm text-muted">No place in Bangladesh is called “{q.trim()}”.</li>}
        </ul>
      </div>
      </div>
      <p id={`${id}-line`} role={error ? "alert" : undefined} className={cn("mt-1 min-h-5 text-[0.8125rem] leading-5", error ? "text-late" : "text-muted")}>{error ?? hint}</p>
    </div>
  );
}
