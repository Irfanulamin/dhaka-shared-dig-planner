"use client";
import { CheckCircle, Drop, Flame } from "@phosphor-icons/react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useTransform, type Transition } from "motion/react";
import { useEffect, useRef, type ReactNode, type Ref } from "react";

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

/** Two cuts run into the same road and become one, in step with the scrolling. */
export function JoiningRoads() {
  const box = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: box, offset: ["start 0.92", "center 0.5"] });
  const way = useTransform(scrollYProgress, (v) => (still ? 1 : v));
  const two = useTransform(way, [0.05, 0.6], [0, 1]);
  const one = useTransform(way, [0.6, 0.95], [0, 1]);
  // A line of no length still shows its round end, so it stays hidden until it starts.
  const twoSeen = useTransform(way, [0.05, 0.07], [0, 1]);
  const oneSeen = useTransform(way, [0.6, 0.62], [0, 1]);
  const tag = useTransform(way, [0.8, 1], [0, 1]);
  const lift = useTransform(tag, [0, 1], [10, 0]);
  return (
    <div ref={box} className="art" aria-hidden>
      <svg viewBox="0 0 340 196" preserveAspectRatio="xMidYMid slice" fill="none">
        <g stroke="#DDE2DD" strokeWidth="10"><path d="M-10 30H350M-10 160H350M60-10V206M270-10V206" /></g><g stroke="#fff" strokeWidth="7"><path d="M-10 30H350M-10 160H350M60-10V206M270-10V206" /></g>
        {["M-10 66H70c60 0 50 32 110 32", "M-10 130H70c60 0 50-32 110-32"].map((d) => <motion.path key={d} d={d} stroke="#101814" strokeWidth="7" strokeLinecap="round" style={{ pathLength: two, opacity: twoSeen }} />)}
        <motion.path d="M178 98H350" stroke="#71D561" strokeWidth="12" style={{ pathLength: one, opacity: oneSeen }} />
        <motion.circle cx="180" cy="98" r="10" fill="#fff" stroke="#101814" strokeWidth="5" style={{ opacity: oneSeen }} />
      </svg>
      <span className="tag" style={{ left: 20, top: 18 }}><Drop size={18} />Water</span><span className="tag" style={{ left: 20, bottom: 18 }}><Flame size={18} />Gas</span>
      <motion.span className="tag" style={{ right: 16, bottom: 44, opacity: tag, y: lift }}><CheckCircle size={18} weight="fill" className="text-finished" />One shared plan</motion.span>
    </div>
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

/** Counts to the new number and can turn around on the way. */
export function CountTo({ value }: { value: number }) {
  const now = useMotionValue(value);
  const whole = useTransform(now, (v) => Math.round(v));
  const still = useReducedMotion();
  useEffect(() => animate(now, value, { duration: still ? 0 : 0.9, ease: EASE }).stop, [now, value, still]);
  return <motion.strong aria-hidden>{whole}</motion.strong>;
}

/** One pill glides to the pressed choice. */
export const GlidingPill = () => <motion.span layoutId="days-pill" aria-hidden className="pill" style={{ borderRadius: 999 }} transition={{ duration: 0.45, ease: EASE }} />;

/** The phone comes up out of the edge of its block while the page scrolls. */
export function RisingPhone({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: box, offset: ["start end", "end end"] });
  const y = useTransform(scrollYProgress, (v) => (still ? 0 : (1 - v) ** 2 * 200));
  return <div ref={box} className="rise" aria-hidden><motion.div className="dev" style={{ y }}>{children}</motion.div></div>;
}
