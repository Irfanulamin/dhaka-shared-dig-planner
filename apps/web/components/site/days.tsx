"use client";
import { Drop, Flame, WifiHigh } from "@phosphor-icons/react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GlidingPill } from "./landing-motion";
import { APART, CREWS, FROM, HANDOVER, MONTHS, SPAN, TOGETHER } from "./shared-cut";

const ICONS = [Drop, Flame, WifiHigh];
const part = (days: number) => (days / SPAN) * 100;

/** `way` runs from 0, each crew alone, to 1, all in one cut. */
function Strip({ way, from, to }: { way: MotionValue<number>; from: [number, number]; to: [number, number] }) {
  const left = useTransform(way, [0, 1], [`${part(from[0])}%`, `${part(to[0])}%`]);
  const width = useTransform(way, [0, 1], [`${part(from[1])}%`, `${part(to[1])}%`]);
  return <motion.i style={{ left, width }} />;
}

/** Three closures slide into one when the graph comes into view. The page keeps scrolling, and the switch plays it again. */
export function Days() {
  const graph = useRef<HTMLDivElement>(null);
  const seen = useInView(graph, { once: true, amount: 0.6 });
  const calm = useReducedMotion();
  const [shared, setShared] = useState(false);
  const mine = useRef(false);
  const way = useMotionValue(0);
  const days = useTransform(way, (v) => Math.round(APART + (TOGETHER - APART) * v));
  const show = useCallback((next: boolean) => { setShared(next); animate(way, next ? 1 : 0, { duration: calm ? 0 : 1.4, ease: [0.65, 0, 0.35, 1] }); }, [calm, way]);
  useEffect(() => {
    if (!seen) return;
    const wait = setTimeout(() => { if (!mine.current) show(true); }, 700);
    return () => clearTimeout(wait);
  }, [seen, show]);
  return (
    <section className="days" aria-labelledby="h-days">
      <div className="wrap">
        <div className="dh">
          <h2 id="h-days">Three crews close a road for {APART} days. One shared cut takes {TOGETHER}.</h2>
          <div className="seg" role="group" aria-label="How the agencies plan">{[false, true].map((m) => <button key={String(m)} type="button" aria-pressed={shared === m} onClick={() => { mine.current = true; show(m); }}>{shared === m ? <GlidingPill /> : null}<span>{m ? "Together" : "Each alone"}</span></button>)}</div>
        </div>
        <div ref={graph} className="dg">
          <div className="big"><motion.strong aria-hidden>{days}</motion.strong><p>days the road is closed</p><p role="status" className="sr-only">{shared ? TOGETHER : APART} days closed</p></div>
          <div className="tl">
            {CREWS.map((c, i) => { const Icon = ICONS[i]!; return [<span key={c.name} className="n"><Icon size={20} aria-hidden />{c.name}</span>, <div key={`${c.name} days`} className="lane"><Strip way={way} from={[c.start, c.days]} to={[FROM + i * HANDOVER, c.days]} /></div>]; })}
            <span className="n">The road</span><div className="road">{CREWS.map((c) => <Strip key={c.name} way={way} from={[c.start, c.days]} to={[FROM, TOGETHER]} />)}</div>
            <div className="mo" aria-hidden>{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
          </div>
        </div>
        <p className="ft">An invented example on one road, with {HANDOVER} days between crews.</p>
      </div>
    </section>
  );
}
