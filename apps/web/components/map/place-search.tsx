"use client";
import { MagnifyingGlass, MapPin } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, useStore } from "@/lib/store";
import type { Point } from "@/lib/core/types";
import type { Place } from "@/lib/places";
import { cn } from "@/lib/utils";

type Found = { name: string; area: string; lng: number; lat: number };

/** One box for roads with roadworks, and with Barikoi also for houses, shops and areas. */
export function PlaceSearch({ value, onChange, onSpot, city, label, placeholder, pill, slot }: { /** On a phone the places stand here, in the list with the roadworks, and not on top of it. */ slot?: HTMLElement | null; value: string; onChange: (text: string) => void; onSpot: (at: Point | null) => void; city: Place; label: string; placeholder: string; /** Inside the search of the live map: a small name above, and no border of its own. */ pill?: boolean }) {
  const on = useStore((s) => s.features.places);
  const [found, setFound] = useState<Found[]>([]);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const typed = useRef(false);
  useEffect(() => {
    if (!on || !typed.current || value.trim().length < 3) return setFound([]);
    let old = false;
    const wait = setTimeout(async () => {
      try {
        const { places } = await api<{ places: Found[] }>(`/places?q=${encodeURIComponent(value.trim())}${city === "all" ? "" : `&city=${city}`}`);
        if (!old) { setFound(places); setProblem(""); }
      } catch (e) {
        if (!old) { setFound([]); setProblem((e as Error).message); }
      }
    }, 350);
    return () => { old = true; clearTimeout(wait); };
  }, [value, on, city]);
  const show = open && on && value.trim().length > 2 && (found.length > 0 || problem);
  const go = (p: Found) => { typed.current = false; onSpot([p.lng, p.lat]); setOpen(false); };
  const row = (p: Found) => (
    <li key={`${p.lng},${p.lat},${p.name}`}><button type="button" onClick={() => go(p)} className="flex w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-soft focus-visible:bg-soft pointer-coarse:min-h-12"><MapPin size={18} className="shrink-0" /><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-xs text-muted">{p.area}</span></span></button></li>
  );
  return (
    <div ref={box} className="relative" onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
        // Inside a form, Enter goes to the first place. It never sends the form.
        if (!pill && e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); if (found[0] && typed.current) go(found[0]); return; }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        const all = [...(box.current?.querySelectorAll<HTMLElement>("input, li button") ?? [])];
        const next = all[all.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)];
        if (next) { e.preventDefault(); next.focus(); }
      }}>
      <label className={cn("relative block", pill && "rounded-md px-3 pt-1.5 pb-1 lg:focus-within:ring-2 lg:focus-within:ring-primary-hover lg:focus-within:ring-inset")}><span className={pill ? "block text-[0.8125rem] leading-[1.125rem] text-muted" : "sr-only"}>{label}</span>
        {pill ? null : <MagnifyingGlass size={18} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />}
        <input type="search" value={value} placeholder={placeholder} autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => { typed.current = true; setOpen(true); onChange(e.target.value); if (!e.target.value) onSpot(null); }}
          className={pill ? "block h-[1.625rem] w-full truncate bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" : "h-11 w-full rounded-md border border-line-strong bg-surface pr-3 pl-10 text-base placeholder:text-muted"} /></label>
      {slot && found.length && value.trim().length > 2 ? createPortal(<ul className="border-b px-3 py-1">{found.slice(0, 3).map(row)}</ul>, slot) : null}
      {show ? (
        <div className={cn(slot !== undefined && "max-lg:hidden", "absolute inset-x-0 top-full z-30 mt-1 animate-[fade-in_0.18s_var(--ease-out)] overflow-hidden rounded-lg border bg-surface shadow-float", pill && "-right-12 mx-1.5 mt-1.5")}>
          {problem ? <p role="alert" className="p-3 text-sm text-balance">{problem}</p> : (
            <ul className="scroll-thin max-h-72 overflow-y-auto p-1">{found.map(row)}</ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
