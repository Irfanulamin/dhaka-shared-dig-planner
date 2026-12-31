"use client";
import { CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { BLANK_ORG, kindOf, ORG_KIND, OrgFields, orgErrors, type OrgErrors } from "@/components/org-fields";
import { Button } from "@/components/ui/button";
import { Field, TextArea } from "@/components/ui/field";
import { drawAreas, FRAME, inFrame, loadAtlas, spotOf, type Atlas } from "@/lib/atlas";
import { holds } from "@/lib/division-map";
import { count } from "@/lib/labels";
import { areaText, CITY_KEYS, DISTRICTS, DIVISION_KEYS, DIVISIONS, type City, type Division } from "@/lib/places";
import { api, isPublic, useStore, type ApiError } from "@/lib/store";
import { useFade } from "@/lib/use-fade";
import { cn } from "@/lib/utils";

const BLANK = { ...BLANK_ORG, person: "", email: "", why: "" };
type Form = typeof BLANK;
type Key = keyof OrgErrors | "person" | "email" | "why";

const check = (f: Form): Partial<Record<Key, string>> => ({
  ...orgErrors(f), ...(f.person.trim().length < 2 ? { person: "Type your name" } : {}), ...(/^\S+@\S+\.\S+$/.test(f.email.trim()) ? {} : { email: "Add an email like name@example.com" }),
});

/** Always one short line, so nothing below the map or beside it moves. */
const areaName = (cities: City[]) => {
  if (!cities.length || cities.length === CITY_KEYS.length) return "All of Bangladesh";
  if (cities.length === 1) return areaText(cities);
  const whole = DIVISION_KEYS.find((d) => DISTRICTS[d].length === cities.length && DISTRICTS[d].every((c) => cities.includes(c)));
  return whole ? `${DIVISIONS[whole].name} Division` : count(cities.length, "district");
};

/** The country with the chosen places in green. A division can be pressed right on the map, which does the same as the field. */
function Area({ cities, onDivision }: { cities: City[]; onDivision?: (division: Division) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const levels = useRef(new Map<City, number>());
  const roadworks = useStore((s) => s.roadworks);
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  useEffect(() => { let on = true; loadAtlas().then((a) => { if (on) setAtlas(a); }, () => {}); return () => { on = false; }; }, []);
  const open = useMemo(() => roadworks.filter((d) => isPublic(d) && (d.status === "working" || d.status === "approved")), [roadworks]);
  const spots = useMemo(() => open.map((d) => { const p = spotOf(d); return { x: p.x, y: p.y, city: d.city }; }), [open]);
  const mine = cities.length ? open.filter((d) => cities.includes(d.city)) : open;
  useEffect(() => {
    const el = canvas.current;
    if (!atlas || !el) return;
    // The green fades from what it is now to the new choice.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, from = new Map(CITY_KEYS.map((c) => [c, levels.current.get(c) ?? 0])), start = performance.now();
    const draw = () => drawAreas(el, atlas, (c) => levels.current.get(c) ?? 0, spots);
    let frame = 0;
    const step = (now: number) => {
      const k = calm ? 1 : Math.max(0, Math.min(1, (now - start) / 380)), e = 1 - (1 - k) ** 3;
      for (const [c, was] of from) levels.current.set(c, was + (Number(cities.includes(c)) - was) * e);
      draw();
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const size = new ResizeObserver(draw);
    size.observe(el);
    return () => { cancelAnimationFrame(frame); size.disconnect(); };
  }, [atlas, spots, cities]);
  const name = useFade(areaName(cities)), sum = useFade(mine.length ? `${count(mine.length, "roadwork")} open or planned` : "No roadwork planned here yet");
  const under = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect(), x = FRAME[0] + ((e.clientX - r.left) / r.width) * (FRAME[2] - FRAME[0]), y = FRAME[1] + ((e.clientY - r.top) / r.height) * (FRAME[3] - FRAME[1]);
    return atlas?.shape.find((s) => holds(s.p, x, y))?.n;
  };
  return (
    <div className="grid justify-items-center">
      <div className="relative w-full max-w-[25rem]" style={{ aspectRatio: ((FRAME[2] - FRAME[0]) / (FRAME[3] - FRAME[1])).toFixed(4) }}>
        <canvas ref={canvas} aria-hidden className={cn("size-full animate-[fade-in_0.6s_var(--ease-out)]", onDivision && "cursor-pointer")} onClick={(e) => { const d = under(e); if (d) onDivision?.(d); }} />
        {DIVISION_KEYS.map((d) => { const { x, y } = inFrame(DIVISIONS[d].at); return (
          <button key={d} type="button" disabled={!onDivision} aria-pressed={DISTRICTS[d].every((c) => cities.includes(c))} aria-label={`${DIVISIONS[d].name} Division`} onClick={() => onDivision?.(d)} style={{ left: `${(x * 100).toFixed(2)}%`, top: `${(y * 100).toFixed(2)}%` }}
            className="absolute min-h-9 -translate-1/2 rounded-full px-2 text-sm font-medium whitespace-nowrap [text-shadow:0_0_3px_#fff,0_0_3px_#fff,0_0_5px_#fff] enabled:hover:text-primary-hover">{DIVISIONS[d].name}</button>
        ); })}
      </div>
      <p aria-live="polite" className="mt-4 h-12 w-full text-center tabular-nums"><span className={cn("block truncate font-medium", name.fade)}>{name.shown}</span><span className={cn("block text-sm text-muted", sum.fade)}>{sum.shown}</span></p>
    </div>
  );
}

export function JoinView() {
  const [form, setForm] = useState<Form>(BLANK);
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [refused, setRefused] = useState<{ field: string; message: string } | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const box = useRef<HTMLFormElement>(null);
  const wrong = check(form);
  const kind = useFade(kindOf(form));
  const error = (key: Key) => (refused?.field === key ? refused.message : touched[key] ? wrong[key] : undefined);
  const set = (change: Partial<Form>) => { setForm((f) => ({ ...f, ...change })); setRefused(null); };
  const leave = (key: Key) => setTouched((t) => ({ ...t, [key]: true }));
  const text = (key: "person" | "email" | "why") => ({ value: form[key], onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }), onBlur: () => { if (form[key]) leave(key); }, error: error(key) });
  const flip = (d: Division) => { const own = DISTRICTS[d], all = own.every((c) => form.cities.includes(c)); set({ cities: all ? form.cities.filter((c) => !own.includes(c)) : CITY_KEYS.filter((c) => form.cities.includes(c) || own.includes(c)) }); };
  return (
    <main className="site-page site-in grid grid-cols-[minmax(0,1fr)] content-start items-start gap-x-20 gap-y-14 pb-20 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
      <div className="min-w-0">
        <h1 className="text-h2 text-balance">Bring your organisation to the planner</h1>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)]">
          <form ref={box} noValidate inert={state === "sent"} className={cn("col-start-1 row-start-1 transition-opacity duration-350", state === "sent" && "opacity-0")} onSubmit={async (e) => {
            e.preventDefault();
            setTouched({ name: true, cities: true, person: true, email: true, why: true });
            if (Object.keys(wrong).length) { requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()); return; }
            setState("busy");
            const { name, ...rest } = form;
            try { await api("/requests", "POST", { ...rest, org_name: name }); setState("sent"); scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { const p = e as ApiError, field = p.field === "org_name" ? "name" : p.field; setRefused({ field: field && field in BLANK ? field : "why", message: p.message }); setState("idle"); }
          }}>
            <OrgFields value={form} onChange={set} errors={{ name: error("name"), cities: error("cities") }} onLeave={leave} />
            <div className="grid gap-x-4 sm:grid-cols-2"><Field label="Your name" placeholder="For example: Rahim Uddin" autoComplete="name" maxLength={80} {...text("person")} /><Field type="email" label="Email" placeholder="name@example.com" autoComplete="email" {...text("email")} /></div>
            <div className={kind.fade}><TextArea label="Message (optional)" placeholder={ORG_KIND[kind.shown].message} maxLength={400} {...text("why")} rows={2} /></div>
            <Button type="submit" kind="primary" wide disabled={state !== "idle"} className="mt-1 h-12 text-base disabled:opacity-80">{state === "busy" ? "Sending" : "Ask to join"}</Button>
          </form>
          <div role="status" inert={state !== "sent"} className={cn("col-start-1 row-start-1 grid content-start justify-items-start gap-3 transition-opacity delay-150 duration-500", state === "sent" ? "opacity-100" : "opacity-0")}>
            {state === "sent" ? <><CheckCircle size={40} weight="fill" className="text-finished" /><h2 className="text-2xl font-semibold">Your request has arrived</h2><p className="text-pretty text-muted">We send the first account to {form.email.trim()} when it is approved.</p><div className="mt-2 flex flex-wrap gap-2"><Button asChild kind="primary"><Link href="/map">Open the live map</Link></Button><Button onClick={() => { setForm(BLANK); setTouched({}); setState("idle"); }}>Send another one</Button></div></> : null}
          </div>
        </div>
      </div>
      <Area cities={form.cities} onDivision={form.type === "city" || state === "sent" ? undefined : flip} />
    </main>
  );
}
