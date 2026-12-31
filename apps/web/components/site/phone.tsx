"use client";
import { motion, useInView } from "motion/react";
import { useId, useRef } from "react";
import { DOTS, LETTERS } from "@/lib/wordmark";
import { InstallButton } from "./install";
import { Reveal, RiseTitle } from "./landing-motion";

const EASE = [0.22, 1, 0.36, 1] as const;

/** A phone that opens Oligoli, drawn in lines, so it stays sharp at every size. */
function Device({ dark }: { dark?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 612 1245" className="block h-auto w-full">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0f4f1" /><stop offset=".35" stopColor="#a3aca6" /><stop offset=".7" stopColor="#7f8983" /><stop offset="1" stopColor="#d5dcd8" /></linearGradient></defs>
      <path d="M4 250v46M4 338v84M4 446v84M608 372v132" stroke="#8d9791" strokeWidth="7" strokeLinecap="round" />
      <rect x="6" width="600" height="1245" rx="98" fill={`url(#${id})`} />
      <rect x="12" y="6" width="588" height="1233" rx="92" fill="#0a0d0b" />
      <rect x="31" y="25" width="550" height="1195" rx="74" fill={dark ? "#0f2f20" : "#fff"} />
      <rect x="214" y="52" width="184" height="52" rx="26" fill="#050706" /><circle cx="369" cy="78" r="11" fill="#151c2b" />
      <g transform="translate(94 536) scale(1.588) translate(-6 -6)"><path d={LETTERS.join("")} fill={dark ? "#fff" : "#16402c"} fillRule="evenodd" /><path d={DOTS.join("")} fill="#71d561" /></g>
    </svg>
  );
}

/** Two phones, one dark and one light. They lie on top of each other, turn out like a fan once, and then everything stands still. */
export function Phone() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.35 });
  return (
    <section className="wrap phone" aria-labelledby="h-phone">
      <div ref={box}><Reveal className="pp" how="open">
        <div className="t"><RiseTitle id="h-phone">One plan for every road, on your phone</RiseTitle><p className="lead">See who is working, until when, and where agencies share one cut. After your first visit it works without internet too.</p><InstallButton className="h-13 border-transparent bg-brand px-6 text-base text-on-brand hover:border-transparent hover:bg-brand-hover" /></div>
        <div className="duo" aria-hidden>
          {[-1, 1].map((side) => (
            <motion.div key={side} initial={{ x: `${side * -44}%`, y: 48, rotate: side * -16 }} animate={seen ? { x: 0, y: 0, rotate: side * 11 } : undefined} transition={{ duration: 1.2, delay: side > 0 ? 0.08 : 0, ease: EASE }}><Device dark={side < 0} /></motion.div>
          ))}
        </div>
      </Reveal></div>
    </section>
  );
}
