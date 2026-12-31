"use client";
import { ArrowClockwise, Trash, UploadSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Avatar, OrgLogo } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Tick } from "@/components/ui/tick";
import { Tip } from "@/components/ui/tooltip";
import { DEMO } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/labels";
import { send, square, type Arrived } from "@/lib/picture";
import { areaText } from "@/lib/places";
import type { Me } from "@/lib/sample/data";
import { act, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ROLE_ICON } from "./handoff";
import { Grid, PageTitle, Rows, Section } from "./parts";

/** A picture that was chosen but not saved. It is sent at once, so saving only has to write down where it lies. */
type Picked = { url: string; blob: Blob; part: number; state: "sending" | "ready" | "failed" };

function Form({ me }: { me: Me }) {
  const on = useStore((s) => s.features.photos);
  const [name, setName] = useState(me.name);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [away, setAway] = useState(false);
  const [problem, setProblem] = useState("");
  const [tried, setTried] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const job = useRef<{ stop: AbortController; done: Promise<Arrived | null> } | null>(null);
  const url = picked?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => () => job.current?.stop.abort(), []);

  const start = (blob: Blob, at: string) => {
    job.current?.stop.abort();
    const stop = new AbortController();
    const change = (next: Partial<Picked>) => { if (!stop.signal.aborted) setPicked((p) => (p?.url === at ? { ...p, ...next } : p)); };
    setProblem("");
    setPicked({ url: at, blob, part: 0, state: "sending" });
    const done = send(blob, (part) => change({ part }), stop.signal).then((a) => { change({ part: 1, state: "ready" }); return a; }, (e: Error) => { change({ state: "failed" }); if (!stop.signal.aborted) setProblem(e.message); return null; });
    job.current = { stop, done };
  };
  const choose = async (file?: File) => {
    if (!file || !on) return;
    try { const blob = await square(file); setAway(false); start(blob, URL.createObjectURL(blob)); } catch (e) { setProblem((e as Error).message); }
  };
  const drop = () => { job.current?.stop.abort(); job.current = null; setPicked(null); setProblem(""); };

  const clean = name.trim().replace(/\s+/g, " ");
  const wrong = clean.length < 2 ? "Type your name, with at least two letters" : undefined;
  const changed = clean !== me.name || Boolean(picked) || away;
  const save = async () => {
    setTried(true);
    if (wrong) return null;
    // Somebody can press Save while the picture is still on its way. Then this waits for the rest of it.
    const picture = picked ? await job.current?.done : undefined;
    if (picked && !picture) return null;
    return act.saveProfile({ name: clean, picture: picture ?? null, remove_picture: away });
  };
  const line = problem || (!on ? "Pictures are not connected yet." : picked?.state === "sending" ? `Sending, ${Math.round(picked.part * 100)}%` : picked?.state === "ready" ? "Ready. Save to keep it." : away ? "Save to take it away." : "JPG, PNG or WebP. The middle is cut to a square.");
  const shown = picked?.url ?? (away ? null : me.picture);

  return (
    <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); form.current?.querySelector<HTMLButtonElement>("[data-save] button")?.click(); }}>
      <div onDragOver={(e) => { if (!on) return; e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void choose(e.dataTransfer.files[0]); }}
        className={cn("flex items-center gap-4 rounded-2xl border border-dashed p-4 transition-colors duration-150 sm:gap-5", over ? "border-primary bg-mint" : "border-line-strong")}>
        <Avatar name={clean || me.name} picture={shown} className="size-24 text-2xl sm:size-28" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <Tip text="Choose a picture from this device, or drop one here"><Button disabled={!on} onClick={() => input.current?.click()}><UploadSimple size={16} />{shown ? "Change picture" : "Add a picture"}</Button></Tip>
            {picked?.state === "failed" ? <Tip text="Send the same picture again"><Button onClick={() => start(picked.blob, picked.url)}><ArrowClockwise size={16} />Try again</Button></Tip>
              : picked ? <Tip text="Keep the picture you had before"><Button kind="ghost" onClick={drop}>Put back</Button></Tip>
                : me.picture ? <Tip text={away ? "Keep your picture" : "Show your first letters instead"}><Button kind="ghost" disabled={!on} onClick={() => { setProblem(""); setAway(!away); }}>{away ? "Put back" : <><Trash size={16} />Take it away</>}</Button></Tip> : null}
          </div>
          <span aria-hidden className={cn("mt-3 block h-1.5 max-w-72 overflow-hidden rounded-full bg-soft transition-opacity duration-300", picked?.state === "sending" ? "opacity-100" : "opacity-0")}><span className="block h-full origin-left rounded-full bg-primary transition-[scale] duration-200 ease-out" style={{ scale: `${picked?.part ?? 0} 1` }} /></span>
          <p role={problem ? "alert" : "status"} className={cn("mt-1.5 flex min-h-10 gap-1.5 text-[0.8125rem] leading-5 text-pretty tabular-nums sm:min-h-5", problem ? "text-late" : "text-muted")}>{picked?.state === "ready" && !problem ? <Tick on className="mt-0.5 shrink-0 text-finished" /> : null}{line}</p>
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Your picture" className="sr-only" tabIndex={-1} onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <div className="mt-5"><Field label="Name" placeholder="For example: Rahim Uddin" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={tried ? wrong : undefined} hint={clean !== me.name ? `Before: ${me.name}` : "Colleagues see it in the change log and in the list of users"} /></div>
      <div className="mt-3 flex items-center justify-end gap-3 border-t pt-4" data-save>
        <p className="mr-auto text-sm text-muted">{changed ? "Not saved yet" : "Nothing changed"}</p>
        <ConfirmButton label="Save" done="Saved" disabled={!changed} onConfirm={save} className="min-w-28" />
      </div>
    </form>
  );
}

/** Every role has this page: the own name and picture can change, the rest is only shown. */
export function Profile() {
  const me = useStore((s) => s.me);
  if (!me) return null;
  const shared = Object.values(DEMO).includes(me.email);
  return (
    <>
      <PageTitle title="Your profile" line="Your name and your picture in the planner." />
      <Grid>
        <Section span={7} title="Name and picture" line={shared ? "Everybody who tries the planner uses this sample account, so they see your changes too." : "Only people who are signed in can see them."}>
          <Form key={`${me.id} ${me.name} ${me.picture ?? ""}`} me={me} />
        </Section>
        <Section span={5} title="Your account" line="A super admin sets these.">
          <Rows items={[
            { name: "Organisation", value: <span className="flex items-center gap-2.5"><OrgLogo org={me} icon={ROLE_ICON[me.role]} /><span className="min-w-0">{me.org}</span></span> },
            { name: "Role", value: ROLE_LABEL[me.role] }, { name: "Email", value: <span className="break-all">{me.email}</span> }, { name: "Works in", value: areaText(me.cities) },
          ]} />
        </Section>
      </Grid>
    </>
  );
}
