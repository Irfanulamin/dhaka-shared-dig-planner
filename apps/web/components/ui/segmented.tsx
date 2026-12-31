"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = { value: string; onChange: (v: string) => void; choices: { value: string; label: string; /** Stands above the word on a phone and beside it on a computer. */ icon?: ReactNode; count?: number }[]; label: string; className?: string };

/** One pill glides to the picked tab. */
export function Segmented({ value, onChange, choices, label, className }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const tab = root.current?.querySelector<HTMLElement>("[aria-pressed=true]");
      if (!pill.current) return;
      pill.current.style.opacity = tab ? "1" : "0";
      if (!tab) return;
      pill.current.style.left = `${tab.offsetLeft}px`;
      pill.current.style.width = `${tab.offsetWidth}px`;
    };
    place();
    const watch = new ResizeObserver(place);
    if (root.current) watch.observe(root.current);
    return () => watch.disconnect();
  }, [value, choices]);
  return (
    <div ref={root} role="group" aria-label={label} className={cn("relative isolate inline-flex max-w-full rounded-lg border bg-soft p-1 desk:rounded-full desk:border-0", className)}>
      <span ref={pill} aria-hidden className="absolute inset-y-1 -z-10 rounded-[calc(var(--radius-lg)-5px)] bg-surface shadow-xs transition-[left,width,opacity] duration-400 ease-out desk:rounded-full desk:bg-primary desk:shadow-none" />
      {choices.map((c) => (
        <button key={c.value} type="button" aria-pressed={c.value === value} onClick={() => onChange(c.value)}
          className={cn("min-w-0 text-sm font-medium transition-colors", c.icon ? "flex h-9 flex-auto items-center [&>svg]:shrink-0 justify-center gap-1.5 px-3 whitespace-nowrap max-sm:h-13 max-sm:flex-col max-sm:gap-0.5 max-sm:px-1.5 max-sm:text-xs" : "h-8 truncate px-3 max-sm:px-2 pointer-coarse:h-10 desk:h-9 desk:px-3.5 desk:max-sm:px-2.5 desk:pointer-coarse:h-10", c.value === value ? "text-foreground desk:text-on-primary" : "text-muted hover:text-foreground")}>
          {c.icon}{c.icon ? <span>{c.label}{c.count === undefined ? null : <span className="ml-1.5 font-normal text-muted tabular-nums max-sm:ml-1">{c.count}</span>}</span> : c.label}
        </button>
      ))}
    </div>
  );
}
