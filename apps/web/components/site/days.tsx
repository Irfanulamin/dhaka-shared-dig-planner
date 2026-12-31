"use client";
import { Drop, Flame, WifiHigh } from "@phosphor-icons/react";
import { animate, cubicBezier, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { GlidingPill, RiseTitle } from "./landing-motion";
import { APART, CREWS, FROM, HANDOVER, MONTHS, SPAN, TOGETHER } from "./shared-cut";

const ICONS = [Drop, Flame, WifiHigh];
const part = (days: number) => (days / SPAN) * 100;
/** A soft start and a long, calm stop. */
const GLIDE = cubicBezier(0.5, 0, 0.1, 1);
/** Each crew leaves a moment after the one before. */
const useTurn = (way: MotionValue<number>, i: number) => useTransform(way, [i * 0.1, 0.8 + i * 0.1], [0, 1], { ease: GLIDE });

/** One crew on its line. Only a transform moves it, so it stays smooth on a slow phone. */
function Crew({ way, i }: { way: MotionValue<number>; i: number }) {
  const crew = CREWS[i]!;
  const x = useTransform(useTurn(way, i), [0, 1], ["0%", `${((FROM + i * HANDOVER - crew.start) / crew.days) * 100}%`]);
  return (
    <div className="lane" style={{ gridRow: i + 2, "--i": i } as CSSProperties}>
      <motion.div className="crew" style={{ left: `${part(crew.start)}%`, width: `${part(crew.days)}%`, x }}><i className="fall" /><i className="job" /><span className={cn("len", i === 2 && "before")}>{crew.days} days</span></motion.div>
    </div>
  );
}

/** The piece of road this crew closes, and the pipe it lays there. */
function Cut({ way, i, pipe }: { way: MotionValue<number>; i: number; pipe?: boolean }) {
  const crew = CREWS[i]!;
  const turn = useTurn(way, i);
  const left = useTransform(turn, [0, 1], [part(crew.start), part(FROM)]);
  const right = useTransform(turn, [0, 1], [100 - part(crew.start + crew.days), 100 - part(FROM + TOGETHER)]);
  const clipPath = useMotionTemplate`inset(0 ${right}% 0 ${left}% round 6px)`;
  return <motion.i className={pipe ? "pipe" : "open"} style={{ clipPath }}>{pipe ? <b style={{ top: `${26 + i * 24}%` }} /> : null}</motion.i>;
}

/** Three closures slide into one when the graph comes into view. The page keeps scrolling, and the switch plays it again. */
export function Days() {
  const graph = useRef<HTMLDivElement>(null);
  const seen = useInView(graph, { once: true, amount: 0.6 });
  const calm = useReducedMotion();
  const [shared, setShared] = useState(false);
  const mine = useRef(false);
  const way = useMotionValue(0);
  const days = useTransform(way, (v) => Math.round(APART + (TOGETHER - APART) * GLIDE(v)));
  const show = useCallback((next: boolean) => { setShared(next); animate(way, next ? 1 : 0, { duration: calm ? 0 : 1.7, ease: "linear" }); }, [calm, way]);
  useEffect(() => {
    if (!seen) return;
    const wait = setTimeout(() => { if (!mine.current) show(true); }, 700);
    return () => clearTimeout(wait);
  }, [seen, show]);
  return (
    <section className="days" aria-labelledby="h-days">
      <div className="wrap">
        <div className="dh">
          <RiseTitle id="h-days">{`Three crews close a road for ${APART} days. One shared cut takes ${TOGETHER}.`}</RiseTitle>
          <div className="seg" role="group" aria-label="How the agencies plan">{[false, true].map((m) => <button key={String(m)} type="button" aria-pressed={shared === m} onClick={() => { mine.current = true; show(m); }}>{shared === m ? <GlidingPill /> : null}<span>{m ? "Together" : "Each alone"}</span></button>)}</div>
        </div>
        <div ref={graph} className="dg">
          <div className="big"><motion.strong aria-hidden>{days}</motion.strong><p>days the road is closed</p><p role="status" className="sr-only">{shared ? TOGETHER : APART} days closed</p></div>
          <div className="tl">
            <div className="mo" aria-hidden>{MONTHS.map((m) => <span key={m.name} style={{ left: `${part(m.from)}%` }}>{m.name}</span>)}</div>
            {CREWS.map((c, i) => { const Icon = ICONS[i]!; return <span key={c.name} className="n" style={{ gridRow: i + 2 }}><Icon size={20} aria-hidden />{c.name}</span>; })}
            {CREWS.map((c, i) => <Crew key={c.name} way={way} i={i} />)}
            <span className="n" style={{ gridRow: 5 }}>The road</span>
            <div className="road">{CREWS.map((c, i) => <Cut key={c.name} way={way} i={i} />)}{CREWS.map((c, i) => <Cut key={c.name} way={way} i={i} pipe />)}</div>
          </div>
        </div>
        <p className="ft">An invented example on one road, with {HANDOVER} days between crews.</p>
      </div>
    </section>
  );
}
