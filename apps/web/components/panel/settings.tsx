"use client";
import { DownloadSimple, Info, Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { RangeField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/field";
import { Tip } from "@/components/ui/tooltip";
import { durationDays } from "@/lib/core/dates";
import type { Rules } from "@/lib/core/types";
import { count, ROLE_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Audit, type Role } from "@/lib/sample/data";
import { act, api, useStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { readable } from "@/lib/utils";
import { Access } from "./admin-parts";
import { DataTable } from "./data-table";
import { ROLE_ICON } from "./handoff";
import { Note, PageTitle, Section, Stamp, Tag } from "./parts";

type NumberRule = Exclude<keyof Rules, "no_work_periods">;
const RULE: { key: NumberRule; label: string; hint: string; /** The server takes the same numbers. */ least: number; most: number }[] = [
  { key: "max_length_m", label: "Longest roadwork in metres", hint: "An agency cannot draw a longer line", least: 50, most: 50_000 },
  { key: "clash_distance_m", label: "Clash distance in metres", hint: "Roadworks closer than this count as the same place", least: 1, most: 500 },
  { key: "min_gap_days", label: "Smallest gap in days", hint: "A new roadwork sooner than this is a clash", least: 1, most: 3650 },
  { key: "min_shared_length_m", label: "Shared length for a high clash, in metres", hint: "Shorter overlaps count as low", least: 1, most: 5000 },
  { key: "handover_days", label: "Handover in days", hint: "Time between two crews in one trench", least: 0, most: 60 },
  { key: "repair_rate_bdt_per_m2", label: "Repair cost in taka per m²", hint: "A placeholder until the official rate is entered", least: 0, most: 1_000_000 },
];

export function RulesPage() {
  const rules = useStore((s) => s.rules);
  const read = (r: Rules) => Object.fromEntries(RULE.map(({ key }) => [key, String(r[key])])) as Record<NumberRule, string>;
  const [form, setForm] = useState(() => read(rules));
  const changed = RULE.filter(({ key }) => form[key].trim() !== String(rules[key]));
  const wrong = (key: NumberRule) => {
    const { least, most } = RULE.find((r) => r.key === key)!, n = Number(form[key].trim());
    return /^\d{1,7}$/.test(form[key].trim()) && n >= least && n <= most ? undefined : `Type a whole number from ${least} to ${new Intl.NumberFormat("en-US").format(most)}`;
  };
  return (
    <>
      <PageTitle title="Rules" line="The numbers behind every clash and every estimate. All of them are starting assumptions." />
      <form onSubmit={async (e) => { e.preventDefault(); if (RULE.some(({ key }) => wrong(key)) || !(await act.setRules({ ...rules, ...Object.fromEntries(RULE.map(({ key }) => [key, Number(form[key])])) }))) return; toast.success("Rules saved", "Clashes and queue labels use the new numbers now."); }}>
        <Section title="Numbers">
          <div className="grid gap-x-6 gap-y-1 md:grid-cols-2">
            {RULE.map(({ key, label, hint }) => <Field key={key} inputMode="numeric" label={label} placeholder="For example: 20" value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} error={wrong(key)} hint={changed.some((c) => c.key === key) ? `Before: ${rules[key]}` : hint} className="tabular-nums" />)}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t pt-4">
            <p className="mr-auto text-sm text-muted tabular-nums">{changed.length ? count(changed.length, "change") : "Nothing changed"}</p>
            <Button disabled={!changed.length} onClick={() => setForm(read(rules))}>Put back</Button><Button type="submit" kind="primary" disabled={!changed.length}>Save the rules</Button>
          </div>
        </Section>
      </form>
      <Times />
    </>
  );
}

/** Holidays, rain and exams. Every change counts at once, for the clash check and for the suggested weeks. */
function Times() {
  const rules = useStore((s) => s.rules);
  const periods = rules.no_work_periods;
  const [draft, setDraft] = useState<Record<string, { from: string; to: string }>>({});
  const [fresh, setFresh] = useState({ name: "", from: "", to: "" });
  const [tried, setTried] = useState(false);
  const save = async (next: Rules["no_work_periods"], title: string, text: string) => { if (!(await act.setRules({ ...rules, no_work_periods: next }))) return false; toast.success(title, text); return true; };
  const name = fresh.name.trim();
  const errors = { name: name.length < 2 ? "Give it a name, like Eid-ul-Fitr" : periods.some((p) => p.name.toLowerCase() === name.toLowerCase()) ? "This name is already in the list" : undefined, days: fresh.from && fresh.to ? undefined : "Choose the first and the last day" };
  return (
    <Section title="Times without roadworks" line="A roadwork that touches these days needs fixing, and no shared week is suggested in them. The days of Eid follow the moon, so check them again when they are announced." className="mt-3 md:mt-4">
      <ul className="divide-y">
        {periods.map((p) => {
          const now = draft[p.name] ?? p;
          return (
            <li key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_19rem_auto] sm:gap-x-4">
              <div className="min-w-0"><p className="truncate font-medium">{p.name}</p><p className="text-sm text-muted tabular-nums">{count(durationDays(p.from, p.to), "day")}</p></div>
              <div className="max-sm:order-3 max-sm:col-span-2"><RangeField bare label={`Days of ${p.name}`} placeholder="Choose the days" from={now.from} to={now.to} onChange={(from, to) => setDraft((d) => ({ ...d, [p.name]: { from, to } }))}
                onClose={() => { const next = draft[p.name]; setDraft(({ [p.name]: _, ...rest }) => rest); if (next?.from && next.to && (next.from !== p.from || next.to !== p.to)) void save(periods.map((o) => (o.name === p.name ? { ...o, ...next } : o)), `${p.name} changed`, "Clashes and suggested weeks use the new days now."); }} /></div>
              <Tip text="Allow roadworks on these days again"><Button kind="ghost" size="icon" aria-label={`Remove ${p.name}`} onClick={() => void save(periods.filter((o) => o.name !== p.name), `${p.name} removed`, "Roadworks are allowed on these days again.")} className="text-muted hover:text-late"><Trash size={18} /></Button></Tip>
            </li>
          );
        })}
      </ul>
      {periods.length ? null : <p className="py-6 text-center text-muted">Roadworks are allowed on every day of the year.</p>}
      <form noValidate className="mt-2 grid items-start gap-x-4 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_19rem_auto]" onSubmit={async (e) => {
        e.preventDefault();
        setTried(true);
        if (errors.name || errors.days) return;
        if (await save([...periods, { ...fresh, name }].sort((a, b) => a.from.localeCompare(b.from)), `${name} added`, "Clashes and suggested weeks use it now.")) { setFresh({ name: "", from: "", to: "" }); setTried(false); }
      }}>
        <Field label="Add a time" placeholder="For example: Exam weeks" maxLength={40} value={fresh.name} onChange={(e) => setFresh((f) => ({ ...f, name: e.target.value }))} error={tried ? errors.name : undefined} />
        <RangeField label="Days" placeholder="Choose the days" min={SAMPLE_TODAY} from={fresh.from} to={fresh.to} onChange={(from, to) => setFresh((f) => ({ ...f, from, to }))} error={tried ? errors.days : undefined} />
        <Button type="submit" kind="primary" className="sm:mt-7">Add this time</Button>
      </form>
    </Section>
  );
}

/** A file for a spreadsheet. A cell that starts like a formula gets a mark in front, so it stays plain text. */
function saveCsv(rows: Audit[]) {
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const lines = [["When", "Role", "Who", "Change", "About", "Before", "After"], ...rows.map((a) => [a.at, ROLE_LABEL[a.role], a.who, a.what, a.entity, a.before, a.after])];
  const url = URL.createObjectURL(new Blob(["\ufeff", lines.map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: `change-log-${SAMPLE_TODAY}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AuditLog() {
  const audit = useStore((s) => s.audit);
  return (
    <>
      <PageTitle title="Change log" line="Who changed what, and when. Nothing here can be edited." action={<Tip text="Save the newest 400 changes for a spreadsheet"><Button onClick={() => saveCsv(audit)} disabled={!audit.length}><DownloadSimple size={16} />Save as a file</Button></Tip>} />
      <DataTable name="log" rows={audit} search={(a) => `${a.who} ${a.what} ${a.entity}`} searchHint="Person, action or roadwork" empty={<p>No change yet.</p>}
        filters={[{ key: "role", label: "Role", choices: (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r], icon: ROLE_ICON[r] })), test: (a, v) => a.role === v }]}
        columns={[
          { key: "what", title: "Change", width: "40%", sort: (a) => a.what, cell: (a) => <span><span className="block truncate font-medium">{a.what}</span><span className="block truncate text-xs text-muted">{a.entity}</span></span> },
          { key: "who", title: "Who", width: "28%", from: "sm", sort: (a) => a.who, cell: (a) => <span><span className="block truncate">{a.who}</span><span className="block truncate text-xs text-muted">{ROLE_LABEL[a.role]}</span></span> },
          { key: "values", title: "Before and after", width: "30%", from: "lg", cell: (a) => a.after ? <span className="flex min-w-0 items-center gap-1.5"><Tag tone="page"><span className="max-w-40 truncate">{readable(a.before) || "Nothing"}</span></Tag><span className="sr-only">to</span><Tag><span className="max-w-40 truncate">{readable(a.after)}</span></Tag></span> : <span className="text-sm text-muted">Nothing to compare</span> },
          { key: "at", title: "When", width: "10rem", cell: (a) => <Stamp at={a.at} /> },
        ]} />
    </>
  );
}

type Said = { id: string; feature: "risk" | "ask" | "week"; model: string; used_fallback: boolean; ms: number; human_decision: string | null; at: string; roadwork: string | null; answer: { verdict?: "go" | "careful" | "stop"; opinion?: string; found?: boolean; option?: string; reason?: string } };
const FEATURE = { risk: "What could go wrong", ask: "Public question", week: "Which weeks" };
const says = ({ answer: a, feature }: Said) => feature === "risk" ? `${{ go: "Looks fine", careful: "With care", stop: "Not ready yet" }[a.verdict ?? "careful"]}. ${a.opinion}` : feature === "week" ? `Weeks ${a.option}. ${a.reason}` : a.found ? "Answered with sources" : "Said that it found nothing";

export function AiPage() {
  const aiOn = useStore((s) => s.aiOn);
  const connected = useStore((s) => s.features.ai);
  const [rows, setRows] = useState<Said[]>([]);
  const [problem, setProblem] = useState("");
  useEffect(() => { api<{ answers: Said[] }>("/ai/answers").then((r) => setRows(r.answers)).catch((e: Error) => setProblem(e.message)); }, []);
  return (
    <>
      <PageTitle title="AI suggestions" line="What the AI said, beside what a person decided." action={<Access on={aiOn} name="AI" what="AI suggestions" onChange={(on) => void act.setAi(on)} />} />
      {connected ? null : <div className="mb-4"><Note icon={Info} tone="warn">No AI key is connected here, so the fixed rules answer.</Note></div>}
      {problem ? <p role="alert" className="mb-4 text-sm">{problem}</p> : null}
      <DataTable name="ai" rows={rows} search={(r) => `${r.roadwork ?? ""} ${says(r)}`} searchHint="Roadwork or answer" empty={<p className="max-w-sm">Nothing yet. A city officer opens a roadwork and presses “What could go wrong?”.</p>}
        columns={[
          { key: "what", title: "About", width: "30%", sort: (r) => r.feature, cell: (r) => <span><span className="block truncate font-medium">{FEATURE[r.feature]}</span><span className="block truncate text-xs text-muted">{r.roadwork ?? "Asked on the public site"}</span></span> },
          { key: "said", title: "The AI said", width: "40%", from: "md", cell: (r) => <span title={says(r)} className="block truncate">{says(r)}</span> },
          { key: "decided", title: "A person decided", width: "30%", cell: (r) => r.human_decision ?? <span className="text-muted">{r.feature === "risk" ? "Not decided yet" : "Nothing to decide"}</span> },
          { key: "model", title: "Written by", width: "12rem", from: "xl", cell: (r) => <span><span className="block truncate">{r.used_fallback ? "Fixed rules" : r.model}</span><span className="block text-xs text-muted tabular-nums">{(r.ms / 1000).toFixed(1)} s</span></span> },
        ]} />
    </>
  );
}
