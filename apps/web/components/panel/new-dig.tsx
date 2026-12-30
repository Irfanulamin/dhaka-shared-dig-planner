"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowCounterClockwise, CheckCircle, MapPin, Trash, WarningCircle } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { DigMap } from "@/components/map/dig-map";
import { PlaceSearch } from "@/components/map/place-search";
import { PURPOSE_ICON } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { lineLengthM } from "@/lib/core/geo";
import { noDigHit } from "@/lib/core/merge";
import { PURPOSES, type Line, type Point } from "@/lib/core/types";
import { PURPOSE_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { CITIES, insideCity, isCity, viewOf, type City } from "@/lib/places";
import { act, api, isPublic, toneOf, useStore, type LineClash } from "@/lib/store";
import { showDate, showMonth } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { PageTitle, Section } from "./parts";

const number = (what: string, min: number, max: number) => z.string().trim().refine((v) => v !== "" && Number(v) >= min && Number(v) <= max, { error: `Type the ${what}, from ${min} to ${max}` });
const day = (what: string) => z.string().min(1, { error: `Choose ${what}` });

const schema = z.object({
  title: z.string().trim().min(4, { error: "Say what the work is, like Water main renewal" }).max(80, { error: "Use 80 letters or fewer" }),
  city: z.string().min(1, { error: "Choose the city of the road" }),
  road: z.string().trim().min(3, { error: "Type the name of the road" }),
  purpose: z.enum(PURPOSES, { error: "Choose what the dig is for" }),
  start_date: day("the first day"), end_date: day("the last day"), earliest_start: day("the earliest day you can start"), latest_end: day("the latest day you must finish"),
  depth_m: number("depth in metres", 0.1, 30), width_m: number("width in metres", 0.1, 30), lanes_closed: number("lanes you close", 0, 12), total_lanes: number("lanes of the road", 1, 12),
}).superRefine((v, ctx) => {
  const say = (path: keyof typeof v, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (v.start_date && v.start_date < SAMPLE_TODAY) say("start_date", "Choose a day from today on");
  if (v.start_date && v.end_date && v.end_date < v.start_date) say("end_date", "Choose a day after the first day");
  if (v.earliest_start && v.start_date && v.earliest_start > v.start_date) say("earliest_start", "This must not be after the first day");
  if (v.latest_end && v.end_date && v.latest_end < v.end_date) say("latest_end", "This must not be before the last day");
  if (Number(v.lanes_closed) > Number(v.total_lanes)) say("lanes_closed", "The road has fewer lanes than this");
});
type Form = z.infer<typeof schema>;

export function NewDig() {
  const router = useRouter();
  const { digs, rules, agency, orgs, place, features } = useStore();
  const [spot, setSpot] = useState<Point | null>(null);
  const [where, setWhere] = useState("");
  const cities = orgs.find((o) => o.id === agency)?.cities ?? [];
  const first = place !== "all" ? place : cities.length === 1 ? cities[0]! : "";
  const [line, setLine] = useState<Line>([]);
  const [lineError, setLineError] = useState("");
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: { title: "", city: first, road: "", purpose: "" as Form["purpose"], start_date: "", end_date: "", earliest_start: "", latest_end: "", depth_m: "", width_m: "", lanes_closed: "", total_lanes: "" },
  });
  const [start, end, picked] = useWatch({ control, name: ["start_date", "end_date", "city"] });
  // The menu can change the city or agency while the form is open.
  const city: City | null = isCity(picked) && cities.includes(picked) ? picked : null;
  useEffect(() => { setValue("city", first); }, [first, agency, setValue]);
  const fit = useMemo(() => [viewOf(city ?? "all")], [city]);
  const ready = line.length > 1 && start && end && end >= start;
  // Only the server knows the other plans, so it does the check. Null means that it is still working.
  const [clashes, setClashes] = useState<LineClash[] | null>(null);
  const [checkProblem, setCheckProblem] = useState("");
  useEffect(() => {
    if (!ready || !city) return;
    let old = false;
    setClashes(null);
    setCheckProblem("");
    const wait = setTimeout(async () => {
      try {
        const result = await api<{ clashes: LineClash[] }>("/digs/check", "POST", { city, line, start_date: start, end_date: end });
        if (!old) setClashes(result.clashes);
      } catch (e) {
        if (!old) setCheckProblem((e as Error).message);
      }
    }, 350);
    return () => { old = true; clearTimeout(wait); };
  }, [ready, city, line, start, end]);
  const closed = ready ? noDigHit(start, end, rules.no_dig_periods) : undefined;
  // Other agencies' plans that are not public stay off this map.
  const around = useMemo(() => digs.filter((d) => isPublic(d) || d.org_id === agency).map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [digs, agency]);

  const checkLine = () => {
    const message = line.length < 2 ? "Click the map at both ends of the dig" : city && !insideCity(line, city) ? `Keep the line inside ${CITIES[city].name}` : lineLengthM(line) > 5000 ? "Keep one dig under 5 km" : "";
    setLineError(message);
    return !message;
  };
  const save = (status: "draft" | "in_review") => (e: React.SyntheticEvent) => {
    const good = checkLine();
    return handleSubmit(async (v) => {
      if (!good || !city) return;
      const saved = await act.addDig({ ...v, city, line, depth_m: Number(v.depth_m), width_m: Number(v.width_m), lanes_closed: Number(v.lanes_closed), total_lanes: Number(v.total_lanes) }, status);
      if (!saved) return;
      toast.success(status === "draft" ? "Draft saved" : "Sent for review", status === "draft" ? "Only your agency can see it." : "The community looks at it, then the city decides.");
      router.push(`/agency?dig=${saved.id}`);
    })(e);
  };

  return (
    <>
      <PageTitle title="Plan a dig" line="Click along the road on the map, then fill in the plan. Clashes show before you send it." />
      <form noValidate onSubmit={save("in_review")} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="grid gap-5 xl:sticky xl:top-20">
          <div>
            {features.places ? <div className="mb-2"><PlaceSearch label="Find a place on the map" placeholder="Road, house or area" city={city ?? "all"} value={where} onChange={(v) => { setWhere(v); setSpot(null); }} onSpot={setSpot} /></div> : null}
            <div className="relative">
              <DigMap full spot={spot} digs={around} fit={fit} onCity={(c) => { if (cities.includes(c)) setValue("city", c, { shouldValidate: true }); }} draft={line} onDraft={(l) => { setLine(l); setLineError(""); }} className={`h-[46svh] rounded-lg border ${lineError ? "border-late" : ""}`} />
              <div className="absolute top-3 left-3 flex gap-2">
                <Button size="sm" disabled={!line.length} onClick={() => setLine(line.slice(0, -1))}><ArrowCounterClockwise size={15} />Undo point</Button>
                <Button size="sm" disabled={!line.length} onClick={() => setLine([])}><Trash size={15} />Clear line</Button>
              </div>
            </div>
            <p role={lineError ? "alert" : undefined} className={`mt-1 min-h-5 text-[0.8125rem] tabular-nums ${lineError ? "text-late" : "text-muted"}`}>{lineError || (line.length > 1 ? `${Math.round(lineLengthM(line))} m long` : "Choose the city, zoom in, then click at the start and the end of the dig")}</p>
          </div>
          <Section title="Clash check" line="The other agency stays hidden until you both agree.">
            <div aria-live="polite" className="scroll-thin grid h-44 content-start gap-3 overflow-y-auto p-4 text-sm">
              {!ready || !city ? <p className="text-muted">Draw the line and choose both days to check.</p> : checkProblem ? <p role="alert">{checkProblem}</p> : !clashes ? <p className="animate-pulse">Checking the other plans</p> : clashes.length || closed ? (
                <>{closed ? <p className="text-pretty">These days fall into “{closed.name}”, when digging is not allowed.</p> : null}{clashes.map((c, i) => (
                  <div key={i} className="flex gap-3"><WarningCircle size={20} weight="fill" className={`mt-0.5 shrink-0 ${c.severity === "high" ? "text-late" : "text-amber"}`} />
                    <div><p className="font-medium">{c.kind === "repaired_recently" ? "This road was repaired recently" : c.yours ? "Your own agency plans work here" : "Another agency plans work here"}</p>
                      <p className="text-muted tabular-nums">{c.start_date && c.end_date ? `${showDate(c.start_date)} to ${showDate(c.end_date)}` : showMonth(c.month)}, {c.shared_length_m} m shared</p></div></div>
                ))}</>
              ) : <p className="flex items-center gap-2"><CheckCircle size={20} weight="fill" className="text-finished" />No clash found.</p>}
            </div>
          </Section>
        </div>
        <Section title="The plan">
          <div className="grid gap-x-4 gap-y-1 p-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="What is the work?" placeholder="For example: Water main renewal" error={errors.title?.message} {...register("title")} /></div>
            <div className="sm:col-span-2"><Controller control={control} name="purpose" render={({ field }) => <SelectField label="Purpose" placeholder="Choose one" value={field.value} onChange={field.onChange} error={errors.purpose?.message} choices={PURPOSES.map((p) => ({ value: p, label: PURPOSE_LABEL[p], icon: PURPOSE_ICON[p] }))} />} /></div>
            <Controller control={control} name="city" render={({ field }) => <SelectField label="City" placeholder="Choose one" value={city ?? ""} onChange={field.onChange} error={errors.city?.message} choices={cities.map((c) => ({ value: c, label: CITIES[c].name, icon: MapPin }))} />} />
            <Field label="Road" placeholder="For example: Pragati Sarani" error={errors.road?.message} {...register("road")} />
            <div className="mt-2 border-t pt-4 sm:col-span-2"><h3 className="font-medium">When</h3></div>
            <Field type="date" label="First day" placeholder="Choose a date" error={errors.start_date?.message} {...register("start_date")} />
            <Field type="date" label="Last day" placeholder="Choose a date" error={errors.end_date?.message} {...register("end_date")} />
            <Field type="date" label="Earliest possible start" placeholder="Choose a date" hint="Helps to find a shared week" error={errors.earliest_start?.message} {...register("earliest_start")} />
            <Field type="date" label="Must finish by" placeholder="Choose a date" error={errors.latest_end?.message} {...register("latest_end")} />
            <div className="mt-2 border-t pt-4 sm:col-span-2"><h3 className="font-medium">How big</h3></div>
            <Field inputMode="decimal" label="Depth in metres" placeholder="2.4" error={errors.depth_m?.message} {...register("depth_m")} />
            <Field inputMode="decimal" label="Width in metres" placeholder="1.5" error={errors.width_m?.message} {...register("width_m")} />
            <Field inputMode="numeric" label="Lanes you close" placeholder="2" error={errors.lanes_closed?.message} {...register("lanes_closed")} />
            <Field inputMode="numeric" label="Lanes of the road" placeholder="6" error={errors.total_lanes?.message} {...register("total_lanes")} />
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t bg-soft p-3"><Button onClick={save("draft")}>Save as a draft</Button><Button type="submit" kind="primary">Send for review</Button></div>
        </Section>
      </form>
    </>
  );
}
