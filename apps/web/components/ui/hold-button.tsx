"use client";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** For big steps. The red fill needs two seconds, and letting go drains it. Enter and Space work the same way. */
export function HoldButton({ label, busy: working, onDone }: { label: string; busy: string; onDone: () => Promise<unknown> }) {
  const [state, setState] = useState<"idle" | "held" | "busy">("idle");
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = () => {
    if (state !== "idle") return;
    setState("held");
    wait.current = setTimeout(async () => { setState("busy"); await onDone(); setState("idle"); }, 2000);
  };
  const stop = () => { if (state === "held") { clearTimeout(wait.current); setState("idle"); } };
  const isKey = (key: string) => key === "Enter" || key === " ";
  return (
    <button type="button" aria-busy={state === "busy"} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (isKey(e.key)) { e.preventDefault(); if (!e.repeat) start(); } }} onKeyUp={(e) => { if (isKey(e.key)) stop(); }}
      className={cn("relative isolate inline-grid h-10 shrink-0 touch-none place-items-center overflow-hidden rounded-full border px-4 text-sm font-medium whitespace-nowrap select-none pointer-coarse:h-11 desk:h-11 desk:px-5", "transition-colors duration-300", state === "idle" ? "border-line bg-surface text-late hover:border-late" : "border-late text-on-primary")}>
      <span aria-hidden className="absolute -inset-px -z-20 bg-late/60" style={{ opacity: state === "idle" ? 0 : 1 }} />
      <span aria-hidden className="absolute -inset-px -z-10 origin-left bg-late" style={{ scale: state === "idle" ? "0 1" : "1 1", transition: `scale ${state === "held" ? "2s linear" : "0.3s var(--ease-out)"}` }} />
      <span className={cn("col-start-1 row-start-1 transition-opacity", state === "busy" && "opacity-0")}>{label}</span>
      <span aria-hidden={state !== "busy"} className={cn("col-start-1 row-start-1 transition-opacity", state !== "busy" && "opacity-0")}>{working}</span>
    </button>
  );
}
