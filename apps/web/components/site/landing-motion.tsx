"use client";
import { motion, useInView, useReducedMotion, type Transition } from "motion/react";
import { useRef, type Ref } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The words of the headline come up out of the line, one after another. Plain CSS, so it plays before the scripts are here. */
export function RisingTitle({ lines }: { lines: string[] }) {
  let n = 0;
  return (
    <h1 aria-label={lines.join(" ")}>
      {lines.map((line) => <span key={line} aria-hidden className="line">{line.split(" ").map((word, i) => <span key={i} className="word"><span style={{ animationDelay: `${n++ * 60}ms` }}>{word}</span></span>)}</span>)}
    </h1>
  );
}

/** The drawing of a city is uncovered from the bottom to the top, once, when it is drawn and in view. */
export function Uncover({ canvas, ready, order }: { canvas: Ref<HTMLCanvasElement>; ready: boolean; order: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const seen = useInView(box, { once: true, amount: 0.25 });
  const still = useReducedMotion();
  const how: Transition = still ? { duration: 0 } : { duration: 1.3, delay: (order % 4) * 0.08, ease: EASE };
  return (
    <span ref={box} className="map">
      <motion.span initial={{ clipPath: "inset(100% 0% 0% 0%)" }} animate={{ clipPath: seen && ready ? "inset(0% 0% 0% 0%)" : "inset(100% 0% 0% 0%)" }} transition={how}><canvas ref={canvas} aria-hidden /></motion.span>
    </span>
  );
}

/** One pill glides to the pressed choice. */
export const GlidingPill = () => <motion.span layoutId="days-pill" aria-hidden className="pill" style={{ borderRadius: 999 }} transition={{ duration: 0.45, ease: EASE }} />;
