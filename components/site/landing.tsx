"use client";
import { ArrowRight, MagnifyingGlass } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DigMap } from "@/components/map/dig-map";
import { Handoff, ROLE_ICON } from "@/components/panel/handoff";
import { Button } from "@/components/ui/button";
import { FloodButton } from "@/components/ui/flood-button";
import { count } from "@/lib/labels";
import type { Role } from "@/lib/sample/data";
import { CITIES, CITY_KEYS, viewOf } from "@/lib/places";
import { isPublic, toneOf, useStore } from "@/lib/store";
import { InstallCard } from "./install";
import { SharedCut } from "./shared-cut";

const SIDES: { role: Role; title: string; text: string; href: string; go: string }[] = [
  { role: "agency", title: "An agency plans a dig", text: "It draws the line on the map. If another agency wants the same road, both get one shared plan.", href: "/agency", go: "Open the agency desk" },
  { role: "ngo", title: "Community groups say what people need", text: "They see the plan before it is decided, and check the road again after the repair.", href: "/ngo", go: "Open the community desk" },
  { role: "city", title: "The city decides", text: "Each city or municipality decides about its own roads. It sees the clash, the shared plan and the community's notes together.", href: "/city", go: "Open the city desk" },
];

const COUNTRY = [viewOf("all")];

export function Landing() {
  const router = useRouter();
  const digs = useStore((s) => s.digs);
  const [road, setRoad] = useState("");
  const open = useMemo(() => digs.filter((d) => isPublic(d) && toneOf(d) !== "finished"), [digs]);
  const lines = useMemo(() => open.map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [open]);
  const example = digs.find((d) => d.id === "d21");
  return (
    <main>
      <section className="mx-auto grid min-h-svh max-w-6xl content-center items-center gap-10 px-5 pt-28 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
        <div>
          <h1 className="text-[clamp(2.25rem,1.3rem+3.6vw,4rem)] leading-[1.06] font-semibold tracking-tight">Dig a road once, not once per agency</h1>
          <p className="mt-5 max-w-lg text-lg text-pretty text-muted">Water, gas, power and internet agencies across Bangladesh put their plans on one map. When two want the same road, they share one cut.</p>
          <div className="mt-8 flex flex-wrap gap-3"><FloodButton href="/map">Open the live map</FloodButton><Button asChild className="h-12 px-5 text-base"><Link href="/login">Sign in to plan</Link></Button></div>
        </div>
        <SharedCut />
      </section>

      <section className="bg-primary text-on-primary">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <h2 className="max-w-2xl text-[clamp(1.75rem,1.3rem+1.8vw,2.75rem)] leading-tight font-semibold tracking-tight">Three sides work on the same dig</h2>
          <ol className="mt-10 grid gap-x-8 gap-y-10 md:grid-cols-3">
            {SIDES.map((s, i) => {
              const Mark = ROLE_ICON[s.role];
              return (
                <li key={s.role} className="relative">
                  {i < 2 ? <span aria-hidden className="absolute top-6 -right-8 left-12 hidden h-0.5 bg-highlight md:block" /> : null}
                  <span className="relative grid size-12 place-items-center rounded-full bg-highlight text-foreground"><Mark size={24} /></span>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-pretty text-on-primary/80">{s.text}</p>
                  <Link href={s.href} className="mt-3 inline-flex min-h-11 items-center gap-2 font-medium underline decoration-highlight decoration-2 underline-offset-4">{s.go}</Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {example ? (
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-16 sm:py-24 lg:grid-cols-2 lg:gap-14">
          <div><h2 className="text-[clamp(1.75rem,1.3rem+1.8vw,2.75rem)] leading-tight font-semibold tracking-tight">Everybody sees whose turn it is</h2><p className="mt-3 max-w-md text-pretty text-muted">Each dig shows the same line in every desk. When one side is done, the next one gets it on their desk at once.</p></div>
          <div className="rounded-xl border bg-surface p-5"><p className="font-semibold">{example.title}</p><p className="mb-5 text-sm text-muted">{example.road}, {CITIES[example.city].name}, sample dig</p><Handoff dig={example} /><Button asChild className="mt-4"><Link href={`/city/queue?dig=${example.id}`}>Open this dig as the city<ArrowRight size={15} /></Link></Button></div>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="grid overflow-hidden rounded-xl border bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="p-6 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight">Is your road next?</h2>
            <p className="mt-2 text-pretty text-muted tabular-nums">{count(open.length, "dig")} planned or open in {CITY_KEYS.length} cities, in this sample.</p>
            <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); router.push(road.trim() ? `/map?q=${encodeURIComponent(road.trim())}` : "/map"); }}>
              <label className="relative min-w-0 flex-1"><span className="sr-only">Road</span><MagnifyingGlass size={18} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input type="search" value={road} onChange={(e) => setRoad(e.target.value)} placeholder="For example: Mirpur Road" className="h-11 w-full rounded-md border border-line-strong bg-surface pr-2 pl-10 text-base placeholder:text-muted" /></label>
              <Button type="submit" kind="primary" className="h-11">Find it</Button>
            </form>
            <ul className="mt-5 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-2">{CITY_KEYS.map((c) => <li key={c}><Link href={`/map?city=${c}`} className="flex h-9 items-center justify-between gap-2 text-sm font-medium underline-offset-4 hover:underline pointer-coarse:h-11">{CITIES[c].name}<span className="font-normal text-muted tabular-nums">{open.filter((d) => d.city === c).length}</span></Link></li>)}</ul>
          </div>
          <DigMap digs={lines} fit={COUNTRY} onCity={(c) => router.push(`/map?city=${c}`)} onPick={(id) => router.push(`/road/${id}`)} className="h-96 border-t lg:h-[34rem] lg:border-t-0 lg:border-l" />
        </div>
        <InstallCard />
        <p className="mt-10 text-sm text-pretty text-muted">All digs are invented, for the SEU CS Spark 2026 hackathon. No agency has supplied data. <Link href="/docs" className="font-medium text-foreground underline underline-offset-4">How it works</Link></p>
      </section>
    </main>
  );
}
