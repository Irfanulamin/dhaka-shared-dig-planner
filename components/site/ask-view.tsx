"use client";
import { Info } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { CITIES, CITY_KEYS } from "@/lib/places";
import { isPublic, useStore } from "@/lib/store";
import { DigCard } from "./dig-card";

const words = (road: string) => road.toLowerCase().split(" ").filter((w) => w.length > 2 && !["road", "avenue", "sarani", "begum", "bir", "uttam"].includes(w));

export function AskView() {
  const digs = useStore((s) => s.digs);
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const line = asked.toLowerCase();
  const city = CITY_KEYS.find((c) => line.includes(CITIES[c].name.toLowerCase()));
  const near = asked ? digs.filter((d) => isPublic(d) && (!city || d.city === city)) : [];
  const onRoad = near.filter((d) => words(d.road).some((w) => line.includes(w)));
  // Only a city was named, so every public dig there fits.
  const found = onRoad.length || !city ? onRoad : near;
  return (
    <main className="mx-auto min-h-svh max-w-2xl px-4 pt-28 pb-16">
      <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.75rem)] leading-tight font-semibold tracking-tight">Ask why a road is blocked</h1>
      <p className="mt-2 text-muted">Write the name of the road, and the city if you know it.</p>
      <form className="mt-7" onSubmit={(e) => { e.preventDefault(); setAsked(text.trim()); }}>
        <Field label="Your question" placeholder="Why is Mirpur Road blocked?" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" kind="primary">Find the digs</Button>
      </form>
      <div aria-live="polite" className="mt-8 min-h-80">
        {!asked ? (
          <><p className="text-sm text-muted">Or press one of these</p><div className="mt-2 flex flex-wrap gap-2">{["Pragati Sarani, Dhaka", "CDA Avenue, Chattogram", "Kalatali Road, Cox's Bazar"].map((r) => <Button key={r} onClick={() => { setText(r); setAsked(r); }}>{r}</Button>)}</div></>
        ) : found.length ? (
          <><p className="flex gap-2 text-sm text-pretty"><Info size={18} className="shrink-0" />Written answers are not connected yet. These are the public digs that match your words.</p><div className="mt-3 overflow-hidden rounded-lg border bg-surface">{found.map((d) => <DigCard key={d.id} dig={d} />)}</div></>
        ) : <p className="text-pretty">No public dig matches your question. Try only the road's name, such as Panthapath.</p>}
      </div>
    </main>
  );
}
