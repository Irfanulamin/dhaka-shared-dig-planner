"use client";
import { CheckCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Reveal, RiseTitle } from "./landing-motion";

const EASE = [0.22, 1, 0.36, 1] as const;
const MOVE = { duration: 0.55, ease: EASE };
const STAY = 2.25;
const STEPS = [
  { title: "Every agency draws its plan", text: "Water, gas and internet each want to open the same road. The planner sees that the plans meet.", link: ["/agency", "Open the agency desk"] },
  { title: "The city adds what people need", text: "An officer marks the clinic and the school. The roadwork moves away from the gate and waits for the exams.", link: ["/city", "Open the city desk"] },
  { title: "They share one cut", text: "The city approves one plan. The road opens once, all three pipes go in, and it is repaired once.", link: ["/docs", "Read how a plan is approved"] },
] as const;

/** The width of one hole, and where the three holes stand in each step. `laid` is the place of the pipe in the shared hole, so every pipe fits in whole. */
const W = 84;
const ALL = W * 3;
const PIPES = [
  { name: "Water", color: "#ffffff", at: [58, 58, 174], laid: 163 },
  { name: "Gas", color: "#71d561", at: [252, 214, 258], laid: 237 },
  { name: "Internet", color: "#a7e49e", at: [446, 446, 342], laid: 310 },
];

const hole = (w: number) => ({ wall: `M0 230 58 181H${w + 58}L${w} 230V390H0z`, floor: `M0 390 58 341H${w}V390z`, side: "M0 230 58 181V341L0 390z" });
const RISE = 28;

function House({ x, w, h, show, wait }: { x: number; w: number; h: number; show: boolean; wait: number }) {
  return (
    <motion.g initial={false} animate={{ opacity: show ? 1 : 0, y: show ? 0 : 22 }} transition={{ duration: 0.35, delay: show ? wait : 0, ease: EASE }}>
      <path d={`M${x + w} ${132 - h}l26-22v${h}l-26 22z`} fill="#a7e49e" />
      <path d={`M${x} ${132 - h}h${w}v${h}h-${w}z`} fill="#d3f3cf" />
      <path d={`M${x + w / 2 - 9} 132v-26h18v26z`} fill="#16402c" />
      {[14, w - 28].map((at) => <path key={at} d={`M${x + at} ${146 - h}h14v14h-14z`} fill="#326c3a" />)}
      {/* The roof: the gable on the right, its far edge, then the side that faces the road. It hangs over the walls a little. */}
      <path d={`M${x + w} ${132 - h}l26-22-13-${RISE - 11}z`} fill="#a7e49e" />
      <path d={`M${x + w + 13} ${121 - h - RISE}l20 ${RISE - 6}`} stroke="#0f2f20" strokeWidth="6" strokeLinecap="round" />
      <path d={`M${x - 10} ${138 - h}L${x + 7} ${121 - h - RISE}H${x + w + 15}L${x + w + 6} ${138 - h}z`} fill="#16402c" stroke="#16402c" strokeWidth="4" strokeLinejoin="round" />
    </motion.g>
  );
}

/** A piece of road, cut open. Three holes stand apart, make room for people, and slide into one. */
function CutRoad({ step }: { step: number }) {
  const id = useId();
  const one = step === 2;
  return (
    <Reveal className="cut" how="open" hidden><div className="in">
      <svg viewBox="0 0 720 470" fill="none">
        <House x={236} w={104} h={66} show={step > 0} wait={0.05} /><House x={470} w={124} h={52} show={step > 0} wait={0.1} />
        <path d="M30 230 150 128H690L570 230z" fill="#16402c" />
        <path d="M570 230 690 128V338L570 440z" fill="#28572f" />
        <path d="M30 230H570V440H30z" fill="#326c3a" />
        <path d="M30 230H570V246H30zM570 230 690 128V144L570 246z" fill="#0f2f20" />
        <path d="M118 155H660" stroke="#fff" strokeWidth="5" strokeDasharray="34 24" />
        {PIPES.map((p, i) => (
          <motion.g key={p.name} initial={false} animate={{ x: p.at[step] }} transition={{ ...MOVE, delay: i * 0.025 }}>
            <path d={hole(W).wall} fill="#0c2318" />
            <path d={hole(W).floor} fill="#1c4a30" />
            <motion.path initial={false} animate={{ opacity: one && i ? 0 : 1 }} transition={{ duration: 0.2, delay: one ? 0.25 : 0 }} d={hole(W).side} fill="#07170f" />
          </motion.g>
        ))}
        {/* Once the three have met, one whole hole covers them, so no line is left between them. */}
        <motion.g initial={false} animate={{ opacity: one ? 1 : 0 }} transition={{ duration: one ? 0.2 : 0.1, delay: one ? 0.3 : 0 }}><g transform={`translate(${PIPES[0]!.at[2]} 0)`}>
          <path d={hole(ALL).wall} fill="#0c2318" /><path d={hole(ALL).floor} fill="#1c4a30" /><path d={hole(ALL).side} fill="#07170f" />
        </g></motion.g>
        {PIPES.map((p, i) => (
          <motion.g key={p.name} initial={false} animate={{ x: one ? p.laid : p.at[step] }} transition={{ ...MOVE, delay: i * 0.025 }}>
            <clipPath id={`${id}${i}`}><motion.rect initial={false} animate={{ width: one ? W + 70 : W }} transition={{ duration: 0.15, delay: one ? 0.35 : 0 }} x="0" y="230" width={W} height="170" /></clipPath>
            <g clipPath={`url(#${id}${i})`}><path d="M42 366 100 317" stroke={p.color} strokeWidth="26" strokeLinecap="round" opacity="0.72" /></g>
            <circle cx="42" cy="366" r="15" fill={p.color} /><circle cx="42" cy="366" r="8" fill="#0c2318" />
          </motion.g>
        ))}
      </svg>
      {PIPES.map((p) => <motion.span key={p.name} className="tag under" initial={false} animate={{ left: `${((p.at[step]! + W / 2) / 720) * 100}%`, opacity: one ? 0 : 1 }} transition={{ ...MOVE, opacity: { duration: 0.3 } }}><i style={{ background: p.color }} />{p.name}</motion.span>)}
      <AnimatePresence initial={false}>
        {step === 1 ? ["Exams until 12 Jan", "Clinic stays open"].map((text, i) => <motion.span key={text} className={cn("tag note", i && "low")} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.3, delay: 0.15 + i * 0.06, ease: EASE }}>{text}</motion.span>) : null}
        {one ? <motion.span key="one" className="tag under" style={{ left: `${(300 / 720) * 100}%` }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.3, delay: 0.35, ease: EASE }}><CheckCircle size={20} weight="fill" className="shrink-0 text-finished" />One cut for all three</motion.span> : null}
      </AnimatePresence>
    </div></Reveal>
  );
}

/** The three steps of a shared roadwork. They run once by themselves, and a press takes over. */
export function Street() {
  const box = useRef<HTMLElement>(null);
  const seen = useInView(box, { amount: 0.45 });
  const calm = useReducedMotion();
  const [step, setStep] = useState(0);
  const [mine, setMine] = useState(false);
  const runs = seen && !mine && !calm && step < STEPS.length - 1;
  useEffect(() => {
    if (!runs) return;
    const wait = setTimeout(() => setStep((s) => s + 1), STAY * 1000);
    return () => clearTimeout(wait);
  }, [runs, step]);
  return (
    <section ref={box} className="street" aria-labelledby="h-street"><div className="wrap">
      <RiseTitle id="h-street">Three agencies need the same road. It opens once.</RiseTitle>
      <div className="sg">
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.title} data-on={step === i}>
              <h3><button type="button" aria-expanded={step === i} onClick={() => { setMine(true); setStep(i); }}>{s.title}</button></h3>
              <div className="more" inert={step !== i}><div><p>{s.text}</p><Link className="link" href={s.link[0]}>{s.link[1]}</Link></div></div>
              <span aria-hidden className="bar"><motion.i key={`${step === i}${runs}`} initial={{ scaleX: step === i && runs ? 0 : step >= i ? 1 : 0 }} animate={{ scaleX: step >= i ? 1 : 0 }} transition={step === i && runs ? { duration: STAY, ease: "linear" } : { duration: 0.3 }} /></span>
            </li>
          ))}
        </ol>
        <CutRoad step={step} />
      </div>
    </div></section>
  );
}
