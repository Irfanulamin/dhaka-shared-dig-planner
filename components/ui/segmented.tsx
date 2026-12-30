"use client";
import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type Props = { value: string; onChange: (v: string) => void; choices: { value: string; label: string }[]; label: string };

/** One pill glides to the picked tab. */
export function Segmented({ value, onChange, choices, label }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const tab = root.current?.querySelector<HTMLElement>("[aria-pressed=true]");
      if (!tab || !pill.current) return;
      pill.current.style.left = `${tab.offsetLeft}px`;
      pill.current.style.width = `${tab.offsetWidth}px`;
    };
    place();
    const watch = new ResizeObserver(place);
    if (root.current) watch.observe(root.current);
    return () => watch.disconnect();
  }, [value, choices]);
  return (
    <div ref={root} role="group" aria-label={label} className="relative isolate inline-flex max-w-full rounded-lg border bg-soft p-1">
      <span ref={pill} aria-hidden className="absolute inset-y-1 -z-10 rounded-[calc(var(--radius-lg)-5px)] bg-surface shadow-xs transition-[left,width] duration-400 ease-out" />
      {choices.map((c) => (
        <button key={c.value} type="button" aria-pressed={c.value === value} onClick={() => onChange(c.value)}
          className={cn("h-8 min-w-0 truncate px-3 text-sm font-medium transition-colors pointer-coarse:h-10", c.value === value ? "text-foreground" : "text-muted hover:text-foreground")}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
