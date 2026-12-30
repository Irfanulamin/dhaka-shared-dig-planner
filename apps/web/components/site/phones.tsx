"use client";
import { BellSimple, CheckCircle, Drop, MagnifyingGlass, WifiSlash } from "@phosphor-icons/react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, type Ref } from "react";
import { Logo } from "@/components/logo";
import { InstallButton } from "./install";

/** Two phones. The first one lies behind with the map, the second one turns around and comes to the front while the page scrolls. */
export function Phones({ map }: { map: Ref<HTMLCanvasElement> }) {
  const box = useRef<HTMLElement>(null);
  const calm = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: box, offset: ["start 0.95", "end 1"] });
  const soft = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.6 });
  const way = useTransform(soft, (v) => (calm ? 1 : v));
  const turn = useTransform(way, [0.15, 0.95], [-200, -12]);
  const up = useTransform(way, [0, 0.95], [260, 0]);
  const size = useTransform(way, [0.15, 0.95], [0.72, 1]);
  const side = useTransform(way, [0.15, 0.95], ["-34%", "0%"]);
  const backTurn = useTransform(way, [0, 1], [34, 16]);
  const backUp = useTransform(way, [0, 1], [140, 0]);
  return (
    <section ref={box} className="wrap phone" aria-labelledby="h-phone"><div className="pp">
      <div className="t"><h2 id="h-phone">Keep the map in your pocket</h2><p className="lead">Open it once with internet. After that your roads are there without internet too.</p><InstallButton className="h-13 border-transparent bg-brand px-6 text-base text-on-brand hover:border-transparent hover:bg-brand-hover" /></div>
      <div className="stand" aria-hidden>
        <motion.div className="ph far" style={{ rotateY: backTurn, y: backUp }}><div className="face"><div className="scr"><canvas ref={map} /><span className="find"><MagnifyingGlass size={18} />Mirpur Road</span></div></div></motion.div>
        <motion.div className="ph near" style={{ rotateY: turn, y: up, x: side, scale: size }}>
          <div className="face"><div className="scr app">
            <p className="top"><Logo className="size-6" />Dig Planner<BellSimple size={20} className="ml-auto" /></p>
            <p className="off"><WifiSlash size={20} />No internet. Your saved roads are here.</p>
            <p className="ti">Mirpur Road</p><p className="su">Dhaka</p>
            <div className="ln"><b>Dhaka WASA</b><span>from 18 Jan</span><i style={{ left: "52%", right: "8%" }} /></div>
            <div className="ln"><b>DPDC</b><span>until 15 Jan</span><i style={{ left: "6%", right: "50%", background: "var(--digging)" }} /></div>
            <p className="tell"><Drop size={20} weight="fill" className="text-planned" />Water work starts in 18 days</p>
            <p className="tell"><CheckCircle size={20} weight="fill" className="text-finished" />Saved on this phone</p>
          </div></div>
          <div className="face rear"><span className="cam"><i /><i /></span><Logo className="size-14" /></div>
        </motion.div>
      </div>
    </div></section>
  );
}
