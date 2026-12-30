"use client";
import { CheckCircle, MagnifyingGlass, WifiSlash } from "@phosphor-icons/react";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, type Ref } from "react";
import { Logo } from "@/components/logo";
import { InstallButton } from "./install";

/** The body is a stack of thin slices, so the phone has true thickness from every side. */
const SLICES = 13;
const GAP = 2;
const FRONT = ((SLICES - 1) * GAP) / 2;
const SOFT = { stiffness: 90, damping: 26, mass: 0.6 };
/** Where the turn starts (its back) and where it rests (the screen, a little from the side). */
const FROM = -212;
const REST = -30;

/** One phone. It turns from its back to its screen while the page scrolls, and leans a little towards the mouse. */
export function Phone({ map }: { map: Ref<HTMLCanvasElement> }) {
  const box = useRef<HTMLElement>(null);
  const calm = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: box, offset: ["start 0.95", "end 0.95"] });
  const soft = useSpring(scrollYProgress, SOFT);
  const way = useTransform(soft, (v) => (calm ? 1 : Math.min(1, Math.max(0, (v - 0.32) / 0.64))));
  const [mx, my] = [useMotionValue(0), useMotionValue(0)];
  const [leanX, leanY] = [useSpring(mx, SOFT), useSpring(my, SOFT)];
  const turn = useTransform(() => FROM + (REST - FROM) * way.get() + leanX.get() * 16);
  const tip = useTransform(() => 16 - 6 * way.get() - leanY.get() * 10);
  const roll = useTransform(way, [0, 1], [-14, 4]);
  const up = useTransform(way, [0, 1], [110, 0]);
  const size = useTransform(way, [0, 1], [0.6, 0.78]);
  /** Less light falls on a side the more it looks away. */
  const shade = useTransform(turn, (v) => 0.6 * Math.max(0, Math.sin((v * Math.PI) / 180) ** 2 - 0.3));
  const ground = useTransform(way, [0, 1], [0.35, 1]);
  return (
    <section ref={box} className="wrap phone" aria-labelledby="h-phone">
      <div className="pp"
        onPointerMove={(e) => { if (calm || e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5); }}
        onPointerLeave={() => { mx.set(0); my.set(0); }}>
        <div className="t"><h2 id="h-phone">Keep the map in your pocket</h2><p className="lead">Open it once with internet. After that your roads are there without internet too.</p><InstallButton className="h-13 border-transparent bg-brand px-6 text-base text-on-brand hover:border-transparent hover:bg-brand-hover" /></div>
        <div className="stand" aria-hidden>
          <motion.span className="ground" style={{ opacity: ground, scaleX: size }} />
          <motion.div className="ph" style={{ rotateX: tip, rotateY: turn, rotateZ: roll, y: up, scale: size }}>
            {Array.from({ length: SLICES }, (_, i) => <span key={i} className="slice" data-mid={i > 3 && i < 9} style={{ transform: `translateZ(${i * GAP - FRONT}px)` }} />)}
            <div className="face" style={{ transform: `translateZ(${FRONT + 0.5}px)` }}>
              <div className="scr">
                <canvas ref={map} />
                <span className="find"><MagnifyingGlass size={18} />Mirpur Road</span>
                <div className="app">
                  <p className="ti">Mirpur Road</p><p className="su">Dhaka</p>
                  <div className="ln"><b>Dhaka WASA</b><span>from 18 Jan</span><i style={{ left: "52%", right: "8%" }} /></div>
                  <div className="ln"><b>DPDC</b><span>until 15 Jan</span><i style={{ left: "6%", right: "50%", background: "var(--digging)" }} /></div>
                  <p className="tell"><WifiSlash size={18} />No internet</p>
                  <p className="tell"><CheckCircle size={18} weight="fill" className="text-finished" />Saved on this phone</p>
                </div>
              </div>
              <motion.span className="dim" style={{ opacity: shade }} />
            </div>
            <div className="face rear" style={{ transform: `translateZ(${-FRONT - 0.5}px) rotateY(180deg)` }}><Logo className="h-12 text-white" /><motion.span className="dim" style={{ opacity: shade }} /></div>
            {[1, 3, 5, 7].map((z) => <span key={z} className="cam" style={{ transform: `translateZ(${-FRONT - z}px) rotateY(180deg)` }}><i /><i /></span>)}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
