"use client";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Tip } from "@/components/ui/tooltip";
import { useGlide } from "@/lib/use-glide";
import { cn, showDate, showDay } from "@/lib/utils";

export type Mark = { key: string; name: string; kind: "bar" | "area" | "line"; color: string; /** One number for every week, also for the weeks that come. */ values: number[]; /** Beside the name, such as the sum of the weeks in view. */ total: number };
const H = 340, TOP = 16, FOOT = 36, LEFT = 36, EDGE = 6, FLOOR = H - FOOT, /** The width of the box beside the pointer, in rem 12.5. */ BOX = 200;

/** Rounds the top of the scale up to a calm number, so the lines behind the graph stand on 0, 10, 20 and so on. */
const scaleOf = (most: number) => { const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((s) => most / s <= 5) ?? Math.ceil(most / 5); return { step, top: Math.max(step, Math.ceil(most / step) * step) }; };

/** How steep the curve is at every point. It never goes above or below its points, so it never shows a number that is not there. */
const slopesOf = (v: number[]) => v.map((_, i) => { const a = i ? v[i]! - v[i - 1]! : null, b = i < v.length - 1 ? v[i + 1]! - v[i]! : null; return a === null ? b ?? 0 : b === null ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
/** The height of the curve between two weeks, for the dot that rides along it. */
function between(v: number[], m: number[], at: number) {
  const i = Math.max(0, Math.min(v.length - 2, Math.floor(at))), t = Math.max(0, Math.min(1, at - i)), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v[i]! + (t3 - 2 * t2 + t) * m[i]! + (3 * t2 - 2 * t3) * v[i + 1]! + (t3 - t2) * m[i + 1]!;
}

type Live = Mark & { v: number[]; slope: number[]; on: number };
/** Where everything stands at this moment. */
type Shape = { w: number; first: number; high: number; slot: number; live: Live[]; x: (i: number) => number; y: (v: number) => number };

/** The picture itself. It is drawn again only when the numbers, the span or the room change, never while the pointer moves. */
const Picture = memo(function Picture({ shape, weeks, now, from, step, top, id }: { shape: Shape; weeks: string[]; now: number; from: number; step: number; top: number; id: string }) {
  const { w, slot, live, x, y } = shape, n = weeks.length;
  const path = (v: number[], m: number[]) => `M${x(0)} ${y(v[0]!)}` + v.slice(1).map((b, i) => `C${x(i + 1 / 3)} ${y(v[i]! + m[i]! / 3)} ${x(i + 2 / 3)} ${y(b - m[i + 1]! / 3)} ${x(i + 1)} ${y(b)}`).join("");
  const bars = live.filter((m) => m.kind === "bar"), curves = live.filter((m) => m.kind !== "bar");
  const each = Math.min(22, (slot * 0.7) / bars.length), today = x(now) + slot / 2;
  const every = Math.max(1, Math.ceil(78 / slot));
  return (
    <svg viewBox={`0 0 ${w} ${H}`} preserveAspectRatio="none" height={H} aria-hidden className="absolute inset-0 w-full overflow-visible text-[0.8125rem]">
      <defs>
        {curves.map((m) => <linearGradient key={m.key} id={`${id}${m.key}`} x1="0" y1={TOP} x2="0" y2={FLOOR} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={m.color} stopOpacity="0.38" /><stop offset="0.55" stopColor={m.color} stopOpacity="0.12" /><stop offset="1" stopColor={m.color} stopOpacity="0" /></linearGradient>)}
        <clipPath id={`${id}all`}><rect x={LEFT} y={0} width={Math.max(0, w - LEFT)} height={H} /></clipPath>
        <clipPath id={`${id}past`}><rect x={LEFT} y={0} width={Math.max(0, today - LEFT)} height={H} /></clipPath>
        <clipPath id={`${id}next`}><rect x={today} y={0} width={Math.max(0, w - today)} height={H} /></clipPath>
      </defs>
      <AnimatePresence initial={false}>
        {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((v) => <motion.g key={v} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}><line x1={LEFT} x2={w} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeOpacity={v ? 0.75 : 1} strokeDasharray={v ? "3 5" : undefined} /><text x={LEFT - 12} y={y(v) + 4} textAnchor="end" fill="var(--muted)">{v}</text></motion.g>)}
      </AnimatePresence>
      <g clipPath={`url(#${id}all)`}>
        <g className="wipe-in">{curves.filter((m) => m.kind === "area").map((m) => { const d = `${path(m.v, m.slope)}L${x(n - 1)} ${FLOOR}L${x(0)} ${FLOOR}Z`; return <g key={m.key} opacity={m.on}><path d={d} fill={`url(#${id}${m.key})`} clipPath={`url(#${id}past)`} /><path d={d} fill={`url(#${id}${m.key})`} opacity="0.45" clipPath={`url(#${id}next)`} /></g>; })}</g>
        {bars.map((m, k) => <g key={m.key} opacity={m.on}>{m.v.map((v, i) => { const tall = FLOOR - y(v); return x(i) < LEFT - slot || tall < 0.5 ? null : <rect key={i} x={x(i) + (k - bars.length / 2) * each + each * 0.06} y={y(v)} width={each * 0.88} height={tall} rx={Math.min(5, each / 3, tall / 2)} fill={m.color} data-week={i} className="grow-y transition-opacity duration-300" style={{ "--i": Math.max(0, i - from) * 1.6, transformBox: "fill-box" } as React.CSSProperties} />; })}</g>)}
        <g className="wipe-in">{curves.map((m) => { const d = path(m.v, m.slope), look = { d, fill: "none", stroke: m.color, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }; return <g key={m.key} opacity={m.on}><path {...look} clipPath={`url(#${id}past)`} /><path {...look} strokeDasharray="1 7" clipPath={`url(#${id}next)`} /></g>; })}</g>
      </g>
      <line x1={today} x2={today} y1={TOP - 4} y2={FLOOR} stroke="var(--line-strong)" strokeOpacity="0.7" />
      <text x={today + 8} y={TOP + 6} fill="var(--muted)">Planned</text>
      {weeks.map((d, i) => ((now - i) % every || x(i) < LEFT + 18 || x(i) > w - 18 ? null : <text key={d} x={x(i)} y={H - 10} textAnchor="middle" fill="var(--muted)" data-x={x(i)} className="transition-opacity duration-200">{showDay(d)}</text>))}
    </svg>
  );
});

/**
 * Bars, a filled line and a plain line on the same weeks and the same scale, after the composed chart of Bklit UI (MIT).
 * Everything glides: another time span zooms, a hidden line fades while the scale follows, and the pointer line has a little weight.
 * The pointer moves only its own light layer: a line, the dots, the day and the box slide on the graphics card, and nothing else is drawn again.
 */
export function Composed({ weeks, now, from, marks, label }: { /** The first day of each week. */ weeks: string[]; /** The week of today. What comes after it is only planned. */ now: number; /** The first week in view. */ from: number; marks: Mark[]; label: string }) {
  const root = useRef<HTMLDivElement>(null), id = useId().replace(/:/g, "");
  const still = useReducedMotion();
  const [w, setW] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  // While the room changes, such as when the menu slides, the picture only stretches along. It is drawn anew once, when the room stands still.
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>, seen = false;
    const watch = new ResizeObserver(([e]) => { const to = Math.round(e!.contentRect.width), draw = () => { seen = to > 0; setW(to); }; clearTimeout(wait); if (seen) wait = setTimeout(draw, 90); else draw(); });
    watch.observe(root.current!);
    return () => { clearTimeout(wait); watch.disconnect(); };
  }, []);

  const n = weeks.length, shown = marks.filter((m) => !hidden.includes(m.key));
  const { step, top } = scaleOf(Math.max(1, ...shown.flatMap((m) => m.values.slice(from))));
  const glide = useGlide([from, top, ...marks.map((m) => (hidden.includes(m.key) ? 0 : 1)), ...marks.flatMap((m) => m.values)], 800);
  const shape = useMemo<Shape>(() => {
    const [first, high] = glide as [number, number], slot = Math.max(0.1, (w - LEFT - EDGE) / (n - first));
    const live = marks.map((m, k) => { const v = glide.slice(2 + marks.length + k * n, 2 + marks.length + (k + 1) * n); return { ...m, v, slope: slopesOf(v), on: glide[2 + k]! }; });
    return { w, first, high, slot, live, x: (i) => LEFT + slot * (i - first + 0.5), y: (v) => TOP + (1 - v / high) * (FLOOR - TOP) };
  }, [glide, w, n, marks]);

  // The line under the pointer follows with a little weight, and its dots stay on the curves between two weeks.
  const picture = useRef<HTMLDivElement>(null), line = useRef<HTMLSpanElement>(null), pill = useRef<HTMLSpanElement>(null), box = useRef<HTMLDivElement>(null);
  const pointer = useMotionValue(0), soft = useSpring(pointer, { stiffness: 600, damping: 38, mass: 0.6 });
  /** 0 is the box at the right of the line, 1 at the left. It glides over, so it never jumps. */
  const side = useMotionValue(0), left = useRef(false);
  const place = useCallback(() => {
    if (!line.current || !pill.current || !box.current) return;
    const v = soft.get(), { first, slot, live, y } = shape;
    line.current.style.transform = `translate3d(${v}px,0,0)`;
    for (const m of live) { const dot = m.kind === "bar" ? null : root.current?.querySelector<HTMLElement>(`[data-dot="${m.key}"]`); if (dot) dot.style.transform = `translate3d(${v}px,${y(between(m.v, m.slope, (v - LEFT) / slot + first - 0.5))}px,0)`; }
    pill.current.style.transform = `translate3d(calc(${Math.max(44, Math.min(shape.w - 44, v))}px - 50%),0,0)`;
    box.current.style.transform = `translate3d(${Math.max(0, Math.min(shape.w - BOX, v + 16 - side.get() * (32 + BOX)))}px,0,0)`;
  }, [shape, soft, side]);
  useLayoutEffect(() => { place(); const stop = [soft.on("change", place), side.on("change", place)]; return () => stop.forEach((off) => off()); }, [place, soft, side]);
  // The other bars step back, and the day below makes room for the one of the pointer.
  useLayoutEffect(() => {
    const near = at === null ? null : LEFT + ((w - LEFT - EDGE) / (n - from)) * (at - from + 0.5);
    picture.current?.querySelectorAll<SVGElement>("[data-week]").forEach((e) => { e.style.opacity = at === null || e.dataset.week === String(at) ? "" : "0.4"; });
    picture.current?.querySelectorAll<SVGElement>("[data-x]").forEach((e) => { e.style.opacity = near !== null && Math.abs(Number(e.dataset.x) - near) < 80 ? "0" : ""; });
  }, [at, w, n, from, shape]);
  const aim = (i: number, enter: boolean) => {
    const to = LEFT + ((w - LEFT - EDGE) / (n - from)) * (i - from + 0.5), over = to > LEFT + (w - LEFT) * (left.current ? 0.5 : 0.6);
    if (over !== left.current || enter) { left.current = over; if (enter || still) side.jump(Number(over)); else animate(side, Number(over), { duration: 0.35, ease: [0.22, 1, 0.36, 1] }); }
    pointer.set(to);
    if (enter || still) soft.jump(to);
    if (i !== at) setAt(i);
  };
  const move = (px: number) => { const own = (px - root.current!.getBoundingClientRect().left - LEFT) / ((w - LEFT - EDGE) / (n - from)); aim(Math.max(from, Math.min(n - 1, from + Math.floor(own))), at === null); };
  const read = Math.max(from, at ?? now);
  const when = (i: number) => (i === now ? "This week" : `Week from ${showDay(weeks[i]!)}`);

  return (
    <div className="min-w-0">
      <div role="group" aria-label="Which numbers to show" className="-mx-1 mb-3 flex flex-wrap gap-1">{marks.map((m) => {
        const on = !hidden.includes(m.key), last = on && shown.length === 1;
        return <Tip key={m.key} text={on ? "Hide this in the graph" : "Show this in the graph"}><button type="button" aria-pressed={on} aria-disabled={last} onClick={() => { if (!last) setHidden((h) => (on ? [...h, m.key] : h.filter((k) => k !== m.key))); }} className={cn("flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm transition-[background-color,color] duration-150 hover:bg-soft pointer-coarse:h-11", !on && "text-muted")}>
          <span aria-hidden className={cn("w-3 transition-opacity duration-300", m.kind === "bar" ? "h-3 rounded-[3px]" : "h-1 rounded-full", !on && "opacity-25")} style={{ background: m.color }} />{m.name}<span className="font-semibold tabular-nums">{m.total}</span>
        </button></Tip>;
      })}</div>
      <div ref={root} role="slider" tabIndex={0} aria-label={label} aria-valuemin={from} aria-valuemax={n - 1} aria-valuenow={read} aria-valuetext={`Week from ${showDate(weeks[read]!)}${read > now ? ", planned" : ""}: ${shown.map((m) => `${m.name} ${m.values[read]}`).join(", ")}`}
        onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} /* A finger that lifts leaves the numbers there. Touching something else closes them. */ onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }} onBlur={() => setAt(null)}
        onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); aim(Math.max(from, Math.min(n - 1, read + d)), at === null); } }}
        className="relative cursor-crosshair touch-pan-y rounded-md tabular-nums" style={{ height: H }}>
        {w ? (
          <>
            <div ref={picture}><Picture shape={shape} weeks={weeks} now={now} from={from} step={step} top={top} id={id} /></div>
            <div aria-hidden className={cn("pointer-events-none absolute inset-0 transition-opacity duration-200", at === null && "opacity-0")}>
              <span ref={line} className="absolute left-0 w-px bg-foreground/30 will-change-transform" style={{ top: TOP, height: FLOOR - TOP }} />
              {marks.filter((m) => m.kind !== "bar").map((m) => <span key={m.key} data-dot={m.key} className="absolute -top-1.5 -left-1.5 size-3 rounded-full border-[2.5px] border-surface transition-opacity duration-300 will-change-transform" style={{ background: m.color, opacity: hidden.includes(m.key) ? 0 : 1 }} />)}
              <span ref={pill} className="absolute bottom-1.5 left-0 rounded-full bg-primary px-3 py-1 text-[0.8125rem] leading-4 font-medium whitespace-nowrap text-on-primary will-change-transform">{showDay(weeks[read]!)}</span>
              <div ref={box} className="absolute top-3 left-0 w-50 rounded-xl bg-surface p-3 text-sm shadow-float will-change-transform">
                <p className="mb-1.5 font-medium whitespace-nowrap">{when(read)}{read > now ? <span className="font-normal text-muted">, planned</span> : null}</p>
                {shown.map((m) => <p key={m.key} className="flex items-center gap-2 leading-6"><span className="size-2.5 rounded-[3px]" style={{ background: m.color }} />{m.name}<span className="ml-auto min-w-9 pl-3 text-right font-medium">{m.values[read]}</span></p>)}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
