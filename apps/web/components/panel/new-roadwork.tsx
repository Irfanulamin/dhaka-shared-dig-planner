"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowCounterClockwise, CheckCircle, Trash, WarningCircle } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { RoadworkMap } from "@/components/map/roadwork-map";
import { simplify } from "@/components/map/roads";
import { PlaceSearch } from "@/components/map/place-search";
import { PURPOSE_ICON } from "@/components/marks";
import { Button } from "@/components/ui/button";
import { RangeField } from "@/components/ui/date-field";
import { Field, SelectField } from "@/components/ui/field";
import { lineLengthM } from "@/lib/core/geo";
import { noWorkHit } from "@/lib/core/merge";
import { PURPOSES, type Line, type Point } from "@/lib/core/types";
import { PURPOSE_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY } from "@/lib/sample/data";
import { districtChoices } from "@/components/ui/place-choices";
import { CITIES, insideCity, isCity, viewOf, type City } from "@/lib/places";
import { act, api, isPublic, toneOf, useStore, type LineClash } from "@/lib/store";
import { showDate, showDay, showMonth } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { PageTitle, Section } from "./parts";

/** The server has the same limit. */
const MOST_POINTS = 60;
/** Keeps the bends of the road, and only as many points as the server takes. */
const lineOf = (pieces: Line[]) => { const all = pieces.flat(); let line = all; for (let m = 2; line.length > MOST_POINTS; m *= 2) line = simplify(all, m); return line; };
const far = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(m / 1000)} km`);

const number = (what: string, min: number, max: number) => z.string().trim().refine((v) => v !== "" && Number(v) >= min && Number(v) <= max, { error: `Type the ${what}, from ${min} to ${max}` });
const day = (what: string) => z.string().min(1, { error: `Choose ${what}` });

const schema = z.object({
  title: z.string().trim().min(4, { error: "Say what the work is, like Water main renewal" }).max(80, { error: "Use 80 letters or fewer" }),
  city: z.string().min(1, { error: "Choose the district of the road" }),
  road: z.string().trim().min(3, { error: "Type the name of the road" }),
  purpose: z.enum(PURPOSES, { error: "Choose what the roadwork is for" }),
  start_date: day("the first day"), end_date: day("the last day"), earliest_start: day("the earliest day you can start"), latest_end: day("the latest day you must finish"),
  depth_m: number("depth in metres", 0.1, 30), width_m: number("width in metres", 0.1, 30), lanes_closed: number("lanes you close", 0, 12), total_lanes: number("lanes of the road", 1, 12),
}).superRefine((v, ctx) => {
  const say = (path: keyof typeof v, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (v.start_date && v.start_date < SAMPLE_TODAY) say("start_date", "Choose a day from today on");
  if (v.start_date && v.end_date && v.end_date < v.start_date) say("end_date", "Choose a day after the first day");
  if (v.earliest_start && v.start_date && v.earliest_start > v.start_date) say("earliest_start", "Start on the first day or earlier");
  if (v.latest_end && v.end_date && v.latest_end < v.end_date) say("latest_end", "Finish on the last day or later");
  if (Number(v.lanes_closed) > Number(v.total_lanes)) say("lanes_closed", "The road has fewer lanes than this");
});
type Form = z.infer<typeof schema>;

export function NewRoadwork() {
  const router = useRouter();
  const { roadworks, rules, agency, orgs, place, features } = useStore();
  /** The super admin sets this in the rules. */
  const MOST_M = rules.max_length_m;
  const [spot, setSpot] = useState<Point | null>(null);
  const [where, setWhere] = useState("");
  const cities = orgs.find((o) => o.id === agency)?.cities ?? [];
  const first = isCity(place) ? place : cities.length === 1 ? cities[0]! : "";
  // Every press adds one piece of road, so "Undo point" takes back the whole piece.
  const [pieces, setPieces] = useState<Line[]>([]);
  const line = useMemo(() => lineOf(pieces), [pieces]);
  const stops = useMemo(() => pieces.map((p) => p.at(-1)!), [pieces]);
  const [lineError, setLineError] = useState("");
  const [lineHint, setLineHint] = useState("");
  const { register, control, handleSubmit, setValue, trigger, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: { title: "", city: first, road: "", purpose: "" as Form["purpose"], start_date: "", end_date: "", earliest_start: "", latest_end: "", depth_m: "", width_m: "", lanes_closed: "", total_lanes: "" },
  });
  const [start, end, early, late, picked, shut, all] = useWatch({ control, name: ["start_date", "end_date", "earliest_start", "latest_end", "city", "lanes_closed", "total_lanes"] });
  const days = (first: "start_date" | "earliest_start", last: "end_date" | "latest_end") => (from: string, to: string) => { const check = { shouldDirty: true, shouldValidate: Boolean(errors[first] || errors[last]) && Boolean(to) }; setValue(first, from, check); setValue(last, to, check); };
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
        const result = await api<{ clashes: LineClash[] }>("/roadworks/check", "POST", { city, line, start_date: start, end_date: end });
        if (!old) setClashes(result.clashes);
      } catch (e) {
        if (!old) setCheckProblem((e as Error).message);
      }
    }, 350);
    return () => { old = true; clearTimeout(wait); };
  }, [ready, city, line, start, end]);
  // Zod compares fields only when all the others are filled, so these two answer at once by themselves.
  const tight = !start || !end || !early || !late ? "" : early > start ? `Start on ${showDay(start)} or earlier` : late < end ? `Finish on ${showDay(end)} or later` : "";
  const lanes = shut && all && Number(shut) > Number(all) ? "The road has fewer lanes than this" : "";
  const closed = ready ? noWorkHit(start, end, rules.no_work_periods) : undefined;
  // Other agencies' plans that are not public stay off this map.
  const around = useMemo(() => roadworks.filter((d) => isPublic(d) || d.org_id === agency).map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [roadworks, agency]);

  /** A press on the map that breaks a rule adds nothing and says why at once, so a wrong line can never be drawn. */
  const draw = (to: Line[]) => {
    const next = lineOf(to);
    setLineHint("");
    if (to.length > pieces.length) {
      const why = !city ? "Choose the district first, then draw the line" : !insideCity(next, city) ? `That point is outside ${CITIES[city].name}. Zoom in and press on the road` : lineLengthM(next) > MOST_M ? `That would be ${far(lineLengthM(next))}. One roadwork can be ${far(MOST_M)} at most` : "";
      if (why) return setLineError(why);
    }
    setPieces(to);
    setLineError("");
  };
  const long = line.length > 1 ? lineLengthM(line) : 0;
  const checkLine = () => {
    const message = line.length < 2 ? "Press the road on the map at both ends of the roadwork" : city && !insideCity(line, city) ? `Keep the line inside ${CITIES[city].name}` : lineLengthM(line) > MOST_M ? `Keep one roadwork under ${far(MOST_M)}` : "";
    setLineError(message);
    return !message;
  };
  const save = (status: "draft" | "in_review") => (e: React.SyntheticEvent) => {
    const good = checkLine();
    return handleSubmit(async (v) => {
      if (!good || !city) return;
      const saved = await act.addRoadwork({ ...v, city, line, depth_m: Number(v.depth_m), width_m: Number(v.width_m), lanes_closed: Number(v.lanes_closed), total_lanes: Number(v.total_lanes) }, status);
      if (!saved) return;
      toast.success(status === "draft" ? "Draft saved" : "Sent for review", status === "draft" ? "The city office cannot see it yet." : "The city office decides next.");
      router.push(`/agency/roadworks?roadwork=${saved.id}`);
    })(e);
  };

  return (
    <>
      <PageTitle title="Plan a roadwork" line="Press the road on the map at both ends, then fill in the plan. Clashes show before you send it." />
      <form noValidate onSubmit={save("in_review")} className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
        {/* On a computer the map stays in view at the right while the form at the left scrolls. */}
        <div className="flex min-w-0 flex-col gap-3 md:gap-4 lg:sticky lg:top-18 lg:order-2">
          <Section className="p-2! md:p-2!">
            {features.places ? <div className="px-2 pt-2 pb-3"><PlaceSearch label="Find a place on the map" placeholder="Road, house or area" city={city ?? "all"} value={where} onChange={(v) => { setWhere(v); setSpot(null); }} onSpot={setSpot} /></div> : null}
            <div className="relative">
              <RoadworkMap full spot={spot} roadworks={around} fit={fit} onCity={(c) => { if (cities.includes(c)) setValue("city", c, { shouldValidate: true }); }} draft={line} stops={stops} onDraft={(piece) => draw([...pieces, piece])} onRefuse={(why, hint) => { setLineError(hint ? "" : why); setLineHint(hint ? why : ""); }} className={`h-[46svh] rounded-[1.125rem] lg:h-[max(18rem,calc(100svh-30.5rem))] ${lineError ? "ring-2 ring-late" : ""}`} />
              <div className="absolute top-3 left-3 flex gap-2">
                <Button size="sm" disabled={!line.length} onClick={() => draw(pieces.slice(0, -1))}><ArrowCounterClockwise size={15} />Undo point</Button>
                <Button size="sm" disabled={!line.length} onClick={() => draw([])}><Trash size={15} />Clear line</Button>
              </div>
            </div>
            <div className="px-2 pt-3 pb-1.5">
              <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full origin-left rounded-full bg-brand transition-transform duration-400 ease-out" style={{ transform: `scaleX(${long / MOST_M})` }} /></div>
              <p role={lineError ? "alert" : undefined} className={`mt-1.5 min-h-10 text-[0.8125rem] leading-5 text-pretty tabular-nums sm:min-h-5 ${lineError ? "text-late" : "text-muted"}`}>{lineError || (long ? `${far(long)} of ${far(MOST_M)}` : lineHint || (line.length ? "Now press where the roadwork ends. The line follows the road." : `Press on the road where the roadwork starts. ${far(MOST_M)} at most.`))}</p>
            </div>
          </Section>
          <Section title="Clash check" line="The other agency stays hidden until you both agree.">
            <div aria-live="polite" className="scroll-thin grid h-36 content-start gap-3 overflow-y-auto">
              {!ready || !city ? <p className="text-muted">Draw the line and choose both days to check.</p> : checkProblem ? <p role="alert">{checkProblem}</p> : !clashes ? <p className="animate-pulse">Checking the other plans</p> : clashes.length || closed ? (
                <>{closed ? <p className="text-pretty">These days fall into “{closed.name}”, when roadworks are not allowed.</p> : null}{clashes.map((c, i) => (
                  <div key={i} className="flex gap-3"><WarningCircle size={20} weight="fill" className={`mt-0.5 shrink-0 ${c.severity === "high" ? "text-late" : "text-amber"}`} />
                    <div><p className="font-medium">{c.kind === "repaired_recently" ? "This road was repaired recently" : c.yours ? "Your own agency plans work here" : "Another agency plans work here"}</p>
                      <p className="text-muted tabular-nums">{c.start_date && c.end_date ? `${showDate(c.start_date)} to ${showDate(c.end_date)}` : showMonth(c.month)}, {c.shared_length_m} m shared</p></div></div>
                ))}</>
              ) : <p className="flex items-center gap-2"><CheckCircle size={20} weight="fill" className="text-finished" />No clash found.</p>}
            </div>
          </Section>
        </div>
        <Section title="The plan" className="lg:col-span-1">
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="What is the work?" placeholder="For example: Water main renewal" error={errors.title?.message} {...register("title")} /></div>
            <div className="sm:col-span-2"><Controller control={control} name="purpose" render={({ field }) => <SelectField label="Purpose" placeholder="Choose one" value={field.value} onChange={field.onChange} error={errors.purpose?.message} choices={PURPOSES.map((p) => ({ value: p, label: PURPOSE_LABEL[p], icon: PURPOSE_ICON[p] }))} />} /></div>
            <Controller control={control} name="city" render={({ field }) => <SelectField label="District" placeholder="Choose one" value={city ?? ""} onChange={field.onChange} error={errors.city?.message} choices={districtChoices(cities)} />} />
            <Field label="Road" placeholder="For example: Pragati Sarani" error={errors.road?.message} {...register("road")} />
            <div className="mt-2 border-t pt-4 sm:col-span-2"><h3 className="font-medium">When</h3></div>
            <Controller control={control} name="start_date" render={({ field }) => <RangeField ref={field.ref} label="Days of the work" placeholder="Choose the days" min={SAMPLE_TODAY} from={start} to={end} onChange={days("start_date", "end_date")} onClose={() => void trigger(["start_date", "end_date"])} error={errors.start_date?.message ?? errors.end_date?.message} />} />
            <Controller control={control} name="earliest_start" render={({ field }) => <RangeField ref={field.ref} label="Earliest start and latest finish" placeholder="Choose the days" hint="How far the work may move" min={SAMPLE_TODAY} from={early} to={late} marks={{ from: start, to: end }} marksName="Your days of work" onChange={days("earliest_start", "latest_end")} onClose={() => void trigger(["earliest_start", "latest_end"])} error={tight || (errors.earliest_start?.message ?? errors.latest_end?.message)} />} />
            <div className="mt-2 border-t pt-4 sm:col-span-2"><h3 className="font-medium">How big</h3></div>
            <Field inputMode="decimal" label="Depth in metres" placeholder="2.4" error={errors.depth_m?.message} {...register("depth_m")} />
            <Field inputMode="decimal" label="Width in metres" placeholder="1.5" error={errors.width_m?.message} {...register("width_m")} />
            <Field inputMode="numeric" label="Lanes you close" placeholder="2" error={lanes || errors.lanes_closed?.message} {...register("lanes_closed")} />
            <Field inputMode="numeric" label="Lanes of the road" placeholder="6" error={errors.total_lanes?.message} {...register("total_lanes")} />
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2 border-t pt-4"><Button onClick={save("draft")}>Save as a draft</Button><Button type="submit" kind="primary">Send for review</Button></div>
        </Section>
      </form>
    </>
  );
}
