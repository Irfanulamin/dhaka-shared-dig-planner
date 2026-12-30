"use client";
import { CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ROLE_ICON } from "@/components/panel/handoff";
import { Button } from "@/components/ui/button";
import { CityPicks } from "@/components/ui/city-picks";
import { Field, SelectField, TextArea, Toggle } from "@/components/ui/field";
import { ORG_LABEL } from "@/lib/labels";
import type { City } from "@/lib/places";
import { api, type ApiError } from "@/lib/store";

const BLANK = { org_name: "", type: "", is_private: false, cities: [] as City[], person: "", email: "", why: "" };
type Key = keyof typeof BLANK;
const KINDS = (["agency", "city"] as const).map((t) => ({ value: t, label: ORG_LABEL[t], icon: ROLE_ICON[t] }));

export function JoinView() {
  const [form, setForm] = useState(BLANK);
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [refused, setRefused] = useState<{ field: string; message: string } | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const box = useRef<HTMLFormElement>(null);
  const wrong: Partial<Record<Key, string>> = {
    ...(form.org_name.trim().length < 2 ? { org_name: "Type the name of your organisation" } : {}), ...(form.type ? {} : { type: "Choose what your organisation does" }),
    ...(form.cities.length ? {} : { cities: "Choose at least one city" }), ...(form.person.trim().length < 2 ? { person: "Type your name" } : {}),
    ...(/^\S+@\S+\.\S+$/.test(form.email.trim()) ? {} : { email: "Add an email like name@example.com" }), ...(form.why.trim().length < 10 ? { why: "Write at least a short sentence" } : {}),
  };
  const error = (key: Key) => (refused?.field === key ? refused.message : touched[key] ? wrong[key] : undefined);
  const set = (change: Partial<typeof BLANK>) => { setForm((f) => ({ ...f, ...change })); setRefused(null); };
  const text = (key: "org_name" | "person" | "email" | "why") => ({ value: form[key], onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }), onBlur: () => { if (form[key]) setTouched((t) => ({ ...t, [key]: true })); }, error: error(key) });
  return (
    <main className="mx-auto grid min-h-svh max-w-6xl items-start gap-x-14 gap-y-8 px-5 pt-28 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="lg:sticky lg:top-28">
        <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.75rem)] leading-tight font-semibold tracking-tight text-balance">Bring your organisation to the planner</h1>
        <p className="mt-3 max-w-md text-lg text-pretty text-muted">Agencies that dig and city offices that decide can ask to join.</p>
        <ol className="mt-7 grid max-w-md gap-4 text-pretty">
          {["You tell us who you are and where you work.", "A super admin reads it and says yes or no.", "With a yes, you get your first account and can plan or decide at once."].map((s, i) => <li key={s} className="grid grid-cols-[2rem_minmax(0,1fr)] items-baseline"><span className="font-semibold tabular-nums">{i + 1}.</span>{s}</li>)}
        </ol>
        <p className="mt-7 max-w-md rounded-md bg-highlight p-3 text-sm text-pretty">This is a demo and everybody can open the super admin sample. Please use invented names and emails.</p>
      </div>
      <div className="grid rounded-xl border bg-surface">
        <form ref={box} noValidate inert={state === "sent"} className={`col-start-1 row-start-1 grid gap-1 p-5 transition-opacity duration-350 sm:p-7 ${state === "sent" ? "opacity-0" : ""}`} onSubmit={async (e) => {
          e.preventDefault();
          setTouched({ org_name: true, type: true, cities: true, person: true, email: true, why: true });
          if (Object.keys(wrong).length) { requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()); return; }
          setState("busy");
          try { await api("/requests", "POST", form); setState("sent"); scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { const p = e as ApiError; setRefused({ field: p.field && p.field in BLANK ? p.field : "why", message: p.message }); setState("idle"); }
        }}>
          <Field label="Organisation" placeholder="For example: Jamuna Gas" maxLength={80} {...text("org_name")} />
          <SelectField label="What does it do?" placeholder="Choose one" value={form.type} choices={KINDS} error={error("type")} hint={form.type === "city" ? "A city office decides about the roads of one city" : "An agency digs, a city office decides"} onChange={(type) => set({ type, is_private: false, cities: type === "city" ? form.cities.slice(0, 1) : form.cities })} />
          <CityPicks label={form.type === "city" ? "City" : "Cities where you work"} single={form.type === "city"} value={form.cities} onChange={(cities) => set({ cities })} error={error("cities")} />
          <div className="mb-3 flex min-h-11 items-center gap-3 text-sm"><Toggle on={form.is_private} label="We are a private company" onChange={(is_private) => set({ is_private: form.type !== "city" && is_private })} />We are a private company</div>
          <div className="grid gap-x-4 sm:grid-cols-2"><Field label="Your name" placeholder="For example: Rahim Uddin" maxLength={80} {...text("person")} /><Field type="email" label="Email" placeholder="name@example.com" {...text("email")} /></div>
          <TextArea label="Why do you want to join?" placeholder="For example: we lay cables under about ten roads each year" maxLength={400} {...text("why")} />
          <Button type="submit" kind="primary" wide disabled={state !== "idle"} className="mt-1 h-12 text-base disabled:opacity-80">{state === "busy" ? "Sending" : "Ask to join"}</Button>
        </form>
        <div role="status" inert={state !== "sent"} className={`col-start-1 row-start-1 grid content-start justify-items-start gap-3 p-6 transition-opacity delay-150 duration-500 sm:p-8 ${state === "sent" ? "opacity-100" : "opacity-0"}`}>
          {state === "sent" ? <><CheckCircle size={40} weight="fill" className="text-finished" /><h2 className="text-2xl font-semibold">Your request has arrived</h2><p className="text-pretty">A super admin reads it next. To see the other side, sign in with the super admin sample and open “Requests to join”.</p><div className="mt-2 flex flex-wrap gap-2"><Button asChild kind="primary"><Link href="/login?to=/admin/requests">Go to sign in</Link></Button><Button onClick={() => { setForm(BLANK); setTouched({}); setState("idle"); }}>Send another one</Button></div></> : null}
        </div>
      </div>
    </main>
  );
}
