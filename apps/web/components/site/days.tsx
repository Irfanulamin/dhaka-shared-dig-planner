"use client";
import { Drop, Flame, WifiHigh } from "@phosphor-icons/react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState, useSyncExternalStore } from "react";
import { GlidingPill } from "./landing-motion";
import { APART, CREWS, FROM, HANDOVER, MONTHS, SPAN, TOGETHER } from "./shared-cut";

const ICONS = [Drop, Flame, WifiHigh];
const part = (days: number) => (days / SPAN) * 100;
/** Only a screen that shows the whole scene at once holds it still while the page scrolls. */
const ROOM = "(min-width: 901px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)";
const useRoom = () => useSyncExternalStore((tell) => { const q = matchMedia(ROOM); q.addEventListener("change", tell); return () => q.removeEventListener("change", tell); }, () => matchMedia(ROOM).matches, () => false);

/** `way` runs from 0, each crew alone, to 1, all in one cut. */
function Strip({ way, from, to }: { way: MotionValue<number>; from: [number, number]; to: [number, number] }) {
  const left = useTransform(way, [0, 1], [`${part(from[0])}%`, `${part(to[0])}%`]);
  const width = useTransform(way, [0, 1], [`${part(from[1])}%`, `${part(to[1])}%`]);
  return <motion.i style={{ left, width }} />;
}

/** Three cuts slide into one while the page scrolls, and the days go down with them. On a small screen the switch does it. */
export function Days() {
  const box = useRef<HTMLElement>(null);
  const room = useRoom();
  const calm = useReducedMotion();
  const [shared, setShared] = useState(false);
  const way = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  const days = useTransform(way, (v) => Math.round(APART + (TOGETHER - APART) * v));
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (!room) return;
    const k = Math.max(0, Math.min(1, (p - 0.18) / 0.55));
    way.set(k * k * (3 - 2 * k));
    setShared(k > 0.5);
  });
  const choose = (next: boolean) => {
    if (!room || !box.current) { setShared(next); animate(way, next ? 1 : 0, { duration: calm ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }); return; }
    const top = box.current.getBoundingClientRect().top + scrollY, more = box.current.offsetHeight - innerHeight;
    scrollTo({ top: top + more * (next ? 0.8 : 0.1), behavior: "smooth" });
  };
  return (
    <section ref={box} className="days" aria-labelledby="h-days">
      <div className="wrap hold">
        <h2 id="h-days" style={{ maxWidth: "17em" }}>Three crews on one road close it for {APART} days. Sharing one cut takes {TOGETHER}.</h2>
        <div className="dg">
          <div className="big">
            <div><motion.strong aria-hidden>{days}</motion.strong><p aria-hidden>days closed, with {shared ? "one shared cut" : "three separate cuts"}</p><p role="status" className="sr-only">{shared ? TOGETHER : APART} days closed</p></div>
            <div className="seg" role="group" aria-label="How the agencies plan">{[false, true].map((m) => <button key={String(m)} type="button" aria-pressed={shared === m} onClick={() => choose(m)}>{shared === m ? <GlidingPill /> : null}<span>{m ? "Together" : "Each alone"}</span></button>)}</div>
          </div>
          <div className="tl">
            {CREWS.map((c, i) => { const Icon = ICONS[i]!; return [<span key={c.name} className="n"><Icon size={20} aria-hidden />{c.name}</span>, <div key={`${c.name} days`} className="lane"><Strip way={way} from={[c.start, c.days]} to={[FROM + i * HANDOVER, c.days]} /></div>]; })}
            <span className="n">The road</span><div className="road">{CREWS.map((c) => <Strip key={c.name} way={way} from={[c.start, c.days]} to={[FROM, TOGETHER]} />)}</div>
            <div className="mo" aria-hidden>{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
            <p className="ft">An invented example on one road, with {HANDOVER} days between crews.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
