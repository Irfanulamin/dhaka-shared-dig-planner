"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Tick } from "./tick";

type Props = {
  label: string;
  done: string;
  /** Runs once the fill has crossed, so the person sees that their press did it. */
  onDone: () => void;
  tone?: "primary" | "danger";
  disabled?: boolean;
  className?: string;
};

export function ConfirmButton({ label, done, onDone, tone = "primary", disabled, className }: Props) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-live="polite"
      onClick={() => {
        if (on) return;
        setOn(true);
        setTimeout(onDone, 900);
      }}
      className={cn(
        "relative isolate inline-grid h-10 shrink-0 place-items-center overflow-hidden rounded-md px-4 text-sm font-medium whitespace-nowrap",
        "transition-[background-color,border-color,color] duration-150 disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-11",
        tone === "primary" ? "bg-primary text-on-primary hover:bg-primary-hover" : "border border-line bg-surface text-late hover:border-late",
        on && "text-on-primary", className,
      )}
    >
      <span aria-hidden className={cn("absolute -inset-px -z-10 origin-left transition-[scale] duration-400 ease-out",
        tone === "primary" ? "bg-finished" : "bg-late", on ? "scale-x-100" : "scale-x-0")} />
      <span aria-hidden={on} className={cn("col-start-1 row-start-1 transition-opacity duration-150", on && "opacity-0")}>{label}</span>
      <span aria-hidden={!on} className={cn("col-start-1 row-start-1 inline-flex items-center gap-2 transition-opacity duration-300", !on && "opacity-0")}>
        <Tick on={on} wait={0.4} />{done}
      </span>
    </button>
  );
}
