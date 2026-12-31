"use client";
import { motion, useInView } from "motion/react";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/** One pill glides to the pressed choice. */
export const GlidingPill = () => <motion.span layoutId="days-pill" aria-hidden className="pill" style={{ borderRadius: 999 }} transition={{ duration: 0.45, ease: EASE }} />;

/** A section title that rises softly into place, once. It stands in the page from the start, only CSS moves it. */
export function RiseTitle({ id, children }: { id: string; children: string }) {
  const box = useRef<HTMLHeadingElement>(null);
  const seen = useInView(box, { once: true, amount: 0.6 });
  return <h2 id={id} ref={box} className="rise" data-in={seen || undefined}>{children}</h2>;
}

/** Comes in once. `lift` rises a little, `open` grows out of a smaller rounded window. */
export function Reveal({ how = "lift", hidden, className, children }: { how?: "lift" | "open"; hidden?: boolean; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.15 });
  return <div ref={box} aria-hidden={hidden || undefined} data-reveal={how} data-in={seen || undefined} className={cn(className)}>{children}</div>;
}
