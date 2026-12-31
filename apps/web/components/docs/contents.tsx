"use client";
import { useEffect, useState, type MouseEvent } from "react";
import { glideTo } from "@/lib/glide-to";
import { cn } from "@/lib/utils";

/** The list of parts beside the page. It marks the part that is being read. */
export function Contents({ parts }: { parts: readonly (readonly [id: string, name: string])[] }) {
  const [at, setAt] = useState(parts[0]![0]);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const line = innerHeight * 0.3;
      let now = parts[0]![0];
      for (const [id] of parts) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line) now = id;
      // The last part is short and never reaches the line.
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) now = parts.at(-1)![0];
      setAt(now);
    };
    const soon = () => { frame ||= requestAnimationFrame(look); };
    look();
    addEventListener("scroll", soon, { passive: true });
    addEventListener("resize", soon);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", soon); removeEventListener("resize", soon); };
  }, [parts]);
  const go = (e: MouseEvent, id: string) => {
    const part = document.getElementById(id);
    if (!part || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    history.pushState(null, "", `#${id}`);
    part.focus({ preventScroll: true });
    glideTo(part);
  };
  return (
    <nav aria-label="On this page" className="mb-10 lg:sticky lg:top-28 lg:mb-0 lg:max-h-[calc(100svh-8rem)] lg:self-start lg:overflow-y-auto lg:scroll-thin">
      <ul className="max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-6 lg:border-l">
        {parts.map(([id, name]) => <li key={id}><a href={`#${id}`} onClick={(e) => go(e, id)} aria-current={at === id ? "location" : undefined} className={cn("flex items-center py-1.5 text-sm transition-colors duration-150 max-lg:min-h-11 max-lg:border-b lg:-ml-px lg:border-l-2 lg:pl-4", at === id ? "lg:border-primary lg:text-foreground" : "lg:border-transparent lg:text-muted lg:hover:text-foreground")}>{name}</a></li>)}
      </ul>
    </nav>
  );
}
