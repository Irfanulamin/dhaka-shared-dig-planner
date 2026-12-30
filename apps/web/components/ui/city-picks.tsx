"use client";
import { CITIES, CITY_KEYS, type City } from "@/lib/places";
import { cn } from "@/lib/utils";
import { Tick } from "./tick";

/** One checkbox for each city. A city office works in one city only, so there a new choice replaces the old one. */
export function CityPicks({ value, onChange, single, error, hint, label = "Cities", locked }: { value: City[]; onChange: (cities: City[]) => void; single?: boolean; error?: string; hint?: string; label?: string; locked?: boolean }) {
  return (
    <fieldset disabled={locked}>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className={cn("grid grid-cols-2 gap-x-3 rounded-md border border-line-strong bg-surface p-1.5 sm:grid-cols-3", error && "border-late ring-3 ring-late/15", locked && "opacity-60")}>
        {CITY_KEYS.map((c) => {
          const on = value.includes(c);
          return (
            <label key={c} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-sm px-2 text-sm transition-colors duration-150 select-none hover:bg-soft has-focus-visible:outline-2 pointer-coarse:h-11">
              <input type={single ? "radio" : "checkbox"} name={single ? "city" : undefined} checked={on} onChange={() => onChange(single ? [c] : on ? value.filter((x) => x !== c) : [...value, c])} className="sr-only" />
              <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center border-2 text-on-primary transition-colors duration-300", single ? "rounded-full" : "rounded-sm", on ? "border-primary bg-primary" : "border-line-strong bg-surface")}><Tick on={on} className="size-3.5" /></span>
              <span className="truncate">{CITIES[c].name}</span>
            </label>
          );
        })}
      </div>
      <p role={error ? "alert" : undefined} className={cn("mt-1 min-h-5 text-[0.8125rem] leading-5", error ? "text-late" : "text-muted")}>{error ?? hint}</p>
    </fieldset>
  );
}
