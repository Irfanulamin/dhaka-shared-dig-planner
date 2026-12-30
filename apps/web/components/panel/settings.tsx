"use client";
import { DownloadSimple } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Tip } from "@/components/ui/tooltip";
import type { Rules } from "@/lib/core/types";
import { count, ROLE_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Audit, type Role } from "@/lib/sample/data";
import { act, api, useStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { showDate } from "@/lib/utils";
import { Access } from "./admin-parts";
import { DataTable } from "./data-table";
import { ROLE_ICON } from "./handoff";
import { PageTitle, Rows, Section } from "./parts";

type NumberRule = Exclude<keyof Rules, "no_dig_periods">;
const RULE: { key: NumberRule; label: string; hint: string }[] = [
  { key: "clash_distance_m", label: "Clash distance in metres", hint: "Digs closer than this count as the same place" },
  { key: "min_gap_days", label: "Smallest gap in days", hint: "Digging again sooner than this is a clash" },
  { key: "min_shared_length_m", label: "Shared length for a high clash, in metres", hint: "Shorter overlaps count as low" },
  { key: "handover_days", label: "Handover in days", hint: "Time between two crews in one trench" },
  { key: "repair_rate_bdt_per_m2", label: "Repair cost in taka per m²", hint: "A placeholder until the official rate is entered" },
];

export function RulesPage() {
  const rules = useStore((s) => s.rules);
  const read = (r: Rules) => Object.fromEntries(RULE.map(({ key }) => [key, String(r[key])])) as Record<NumberRule, string>;
  const [form, setForm] = useState(() => read(rules));
  const changed = RULE.filter(({ key }) => form[key].trim() !== String(rules[key]));
  const wrong = (key: NumberRule) => (/^\d{1,7}$/.test(form[key].trim()) ? undefined : "Type a whole number, like 20");
  return (
    <>
      <PageTitle title="Rules" line="The numbers behind every clash and every estimate. All of them are starting assumptions." />
      <form onSubmit={async (e) => { e.preventDefault(); if (RULE.some(({ key }) => wrong(key)) || !(await act.setRules({ ...rules, ...Object.fromEntries(RULE.map(({ key }) => [key, Number(form[key])])) }))) return; toast.success("Rules saved", "Clashes and queue labels use the new numbers now."); }}>
        <Section title="Numbers">
          <div className="grid gap-x-6 gap-y-1 p-4 md:grid-cols-2">
            {RULE.map(({ key, label, hint }) => <Field key={key} inputMode="numeric" label={label} placeholder="For example: 20" value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} error={wrong(key)} hint={changed.some((c) => c.key === key) ? `Before: ${rules[key]}` : hint} className="tabular-nums" />)}
          </div>
          <div className="flex items-center justify-end gap-2 border-t bg-soft p-3">
            <p className="mr-auto pl-1 text-sm text-muted tabular-nums">{changed.length ? count(changed.length, "change") : "Nothing changed"}</p>
            <Button disabled={!changed.length} onClick={() => setForm(read(rules))}>Put back</Button><Button type="submit" kind="primary" disabled={!changed.length}>Save the rules</Button>
          </div>
        </Section>
      </form>
      <Section title="Times without digging" line="No shared dig is suggested in these periods." className="mt-6"><div className="px-4 py-1"><Rows items={rules.no_dig_periods.map((p) => ({ name: p.name, value: `${showDate(p.from)} – ${showDate(p.to)}` }))} /></div></Section>
    </>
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
      <DataTable name="log" rows={audit} search={(a) => `${a.who} ${a.what} ${a.entity}`} searchHint="Person, action or dig" empty={<p>No change yet.</p>}
        filters={[{ key: "role", label: "Role", choices: (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r], icon: ROLE_ICON[r] })), test: (a, v) => a.role === v }]}
        columns={[
          { key: "what", title: "Change", width: "40%", sort: (a) => a.what, cell: (a) => <span><span className="block truncate font-medium">{a.what}</span><span className="block truncate text-xs text-muted">{a.entity}</span></span> },
          { key: "who", title: "Who", width: "28%", from: "sm", sort: (a) => a.who, cell: (a) => <span><span className="block truncate">{a.who}</span><span className="block truncate text-xs text-muted">{ROLE_LABEL[a.role]}</span></span> },
          { key: "values", title: "Before and after", width: "30%", from: "lg", cell: (a) => a.after ? `${a.before || "Nothing"} to ${a.after}` : <span className="text-muted">Not recorded</span> },
          { key: "at", title: "When", width: "10rem", cell: (a) => <span className="tabular-nums">{a.at}</span> },
        ]} />
    </>
  );
}

type Said = { id: string; feature: "risk" | "ask" | "week"; model: string; used_fallback: boolean; ms: number; human_decision: string | null; at: string; dig: string | null; answer: { verdict?: "go" | "careful" | "stop"; opinion?: string; found?: boolean; option?: string; reason?: string } };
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
      {connected ? null : <p className="mb-4 rounded-md bg-soft p-3 text-sm">No AI key is connected here, so the fixed rules answer.</p>}
      {problem ? <p role="alert" className="mb-4 text-sm">{problem}</p> : null}
      <DataTable name="ai" rows={rows} search={(r) => `${r.dig ?? ""} ${says(r)}`} searchHint="Dig or answer" empty={<p className="max-w-sm">Nothing yet. A city officer opens a dig and presses “What could go wrong?”.</p>}
        columns={[
          { key: "what", title: "About", width: "30%", sort: (r) => r.feature, cell: (r) => <span><span className="block truncate font-medium">{FEATURE[r.feature]}</span><span className="block truncate text-xs text-muted">{r.dig ?? "Asked on the public site"}</span></span> },
          { key: "said", title: "The AI said", width: "40%", from: "md", cell: (r) => <span title={says(r)} className="block truncate">{says(r)}</span> },
          { key: "decided", title: "A person decided", width: "30%", cell: (r) => r.human_decision ?? <span className="text-muted">{r.feature === "risk" ? "Not decided yet" : "Nothing to decide"}</span> },
          { key: "model", title: "Written by", width: "12rem", from: "xl", cell: (r) => <span><span className="block truncate">{r.used_fallback ? "Fixed rules" : r.model}</span><span className="block text-xs text-muted tabular-nums">{(r.ms / 1000).toFixed(1)} s</span></span> },
        ]} />
    </>
  );
}
