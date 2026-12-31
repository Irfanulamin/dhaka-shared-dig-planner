"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Tick } from "./tick";

type Props = {
  label: string;
  done: string;
  /** Null or an error means it did not work: the color drains back and no tick is written. */
  onConfirm: () => Promise<object | null>;
  tone?: "primary" | "danger";
  disabled?: boolean;
  className?: string;
};

export function ConfirmButton({ label, done, onConfirm, tone = "primary", disabled, className }: Props) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [busy, on] = [state !== "idle", state === "done"];
  return (
    <button
      type="button"
      disabled={disabled}
      aria-live="polite"
      aria-busy={state === "busy"}
      onClick={async () => {
        if (busy) return;
        setState("busy");
        setState((await onConfirm().catch(() => null)) ? "done" : "idle");
      }}
      className={cn(
        "relative isolate inline-grid h-10 shrink-0 place-items-center overflow-hidden rounded-full px-4 text-sm font-medium whitespace-nowrap desk:h-11 desk:px-5 desk:text-[0.9375rem]",
        "transition-[background-color,border-color,color] duration-150 disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-11",
        tone === "primary" ? "bg-brand text-on-brand hover:bg-brand-hover" : "border border-line bg-surface text-late hover:border-late desk:hover:bg-bad",
        busy && "text-on-primary", className,
      )}
    >
      <span aria-hidden className={cn("absolute -inset-px -z-10 origin-left transition-[scale] duration-400 ease-out",
        tone === "primary" ? "bg-finished" : "bg-late", busy ? "scale-x-100" : "scale-x-0")} />
      <span aria-hidden={on} className={cn("col-start-1 row-start-1 transition-opacity duration-150", on && "opacity-0")}>{label}</span>
      <span aria-hidden={!on} className={cn("col-start-1 row-start-1 inline-flex items-center gap-2 transition-opacity duration-300", !on && "opacity-0")}>
        <Tick on={on} wait={0.15} />{done}
      </span>
    </button>
  );
}
