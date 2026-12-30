"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The color spreads from the point where the pointer comes in, and drains where it leaves. */
export function FloodButton({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const aim = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
  };
  const inside = "col-start-1 row-start-1 inline-flex h-12 items-center justify-center gap-2 px-6";
  return (
    <Link href={href} onPointerEnter={aim} onPointerLeave={aim} onPointerDown={aim}
      className={cn("group relative inline-grid overflow-hidden rounded-md bg-primary font-medium whitespace-nowrap text-on-primary [--x:50%] [--y:50%]", className)}>
      <span className={inside}>{children}</span>
      <span aria-hidden className={cn(inside, "-m-px bg-highlight text-foreground transition-[clip-path] duration-900 ease-out [clip-path:circle(0_at_var(--x)_var(--y))] group-hover:[clip-path:circle(140%_at_var(--x)_var(--y))] group-focus-visible:[clip-path:circle(140%_at_var(--x)_var(--y))] group-active:[clip-path:circle(140%_at_var(--x)_var(--y))]")}>{children}</span>
    </Link>
  );
}
