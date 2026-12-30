"use client";
import { Buildings, HandHeart, SealCheck, UserPlus, type Icon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, SelectField, Toggle } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { Tip } from "@/components/ui/tooltip";
import type { Rules } from "@/lib/core/types";
import { count, ROLE_LABEL } from "@/lib/labels";
import type { Role } from "@/lib/sample/data";
import { CITIES, CITY_KEYS } from "@/lib/places";
import { act, api, orgName, useStore, worksIn } from "@/lib/store";
import { toast } from "@/lib/toast";
import { showDate } from "@/lib/utils";
import { DataTable } from "./data-table";
import { PageTitle, Rows, Section } from "./parts";

const TYPE = { agency: "Agency", ngo: "Community group", city: "City or municipality" };
const TYPE_ICON: Record<keyof typeof TYPE, Icon> = { agency: Buildings, ngo: HandHeart, city: SealCheck };
const ROLE_ICON: Record<Role, Icon> = { agency: Buildings, ngo: HandHeart, city: SealCheck };
const ROLES = Object.keys(ROLE_LABEL) as Role[];

const Access = ({ on, name, what, onChange, locked }: { on: boolean; name: string; what: string; onChange: (on: boolean) => void; locked?: string }) => locked ? <Tip text={locked}><span tabIndex={0} className="text-[0.8125rem] text-muted">{on ? "On" : "Off"}</span></Tip> : (
  <Tip text={on ? `Stop ${what}` : `Allow ${what}`}><span className="inline-flex items-center gap-2.5"><Toggle on={on} label={`${name}: ${what}`} onChange={onChange} /><span className="w-8 text-[0.8125rem] max-sm:hidden">{on ? "On" : "Off"}</span></span></Tip>
);

export function Orgs() {
  const { orgs: all, people, place, me } = useStore();
  const orgs = all.filter((o) => worksIn(all, o.id, place));
  return (
    <>
      <PageTitle title="Organisations" line="Everyone who can plan, review or approve a dig." />
      <DataTable name="orgs" rows={orgs} search={(o) => `${o.name} ${o.cities.map((c) => CITIES[c].name).join(" ")}`} searchHint="For example: DESCO" empty={<p>No organisation yet.</p>}
        filters={[{ key: "type", label: "Type", choices: (Object.keys(TYPE) as (keyof typeof TYPE)[]).map((t) => ({ value: t, label: TYPE[t], icon: TYPE_ICON[t] })), test: (o, v) => o.type === v }]}
        columns={[
          { key: "name", title: "Name", width: "45%", sort: (o) => o.name, cell: (o) => { const Mark = TYPE_ICON[o.type]; return <span className="flex min-w-0 items-center gap-2.5"><Mark size={20} className="shrink-0" /><span className="min-w-0"><span className="block truncate font-medium">{o.name}</span><span className="block truncate text-xs text-muted">{TYPE[o.type]}{o.is_private ? ", private company" : ""}, {o.cities.length === CITY_KEYS.length ? "all cities" : o.cities.map((c) => CITIES[c].name).join(", ")}</span></span></span>; } },
          { key: "users", title: "Users", width: "6rem", from: "sm", sort: (o) => people.filter((p) => p.org_id === o.id).length, cell: (o) => <span className="tabular-nums">{people.filter((p) => p.org_id === o.id).length}</span> },
          { key: "active", title: "Can sign in", width: "8rem", sort: (o) => Number(o.active), cell: (o) => <Access on={o.active} name={o.name} what="signing in" onChange={(on) => void act.setOrg(o.id, on)} locked={o.id === me?.org_id ? "Your own office stays on" : o.cities.some((c) => me?.cities.includes(c)) ? undefined : "Another city manages this one"} /> },
        ]} />
    </>
  );
}

export function Users() {
  const { people: all, orgs, place, me } = useStore();
  const [made, setMade] = useState<{ name: string; password: string } | null>(null);
  const mine = (org: string) => orgs.find((o) => o.id === org)?.cities.some((c) => me?.cities.includes(c));
  const people = all.filter((p) => worksIn(orgs, p.org_id, place));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "", org_id: "" });
  const [tried, setTried] = useState(false);
  const errors = {
    name: form.name.trim().length < 2 ? "Type the person's name" : undefined,
    email: !/^\S+@\S+\.\S+$/.test(form.email) ? "Add an email like name@example.com" : all.some((p) => p.email === form.email.toLowerCase()) ? "This email already has an account" : undefined,
    role: form.role ? undefined : "Choose what this person may do", org_id: form.org_id ? undefined : "Choose where this person works",
  };
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const fits = orgs.filter((o) => (!form.role || o.type === form.role) && mine(o.id));
  return (
    <>
      <PageTitle title="Users" line="Who can sign in, and what each person may do." action={<Tip text="Make an account for somebody"><Button kind="primary" onClick={() => { setForm({ name: "", email: "", role: "", org_id: "" }); setTried(false); setMade(null); setOpen(true); }}><UserPlus size={16} />Add a user</Button></Tip>} />
      <DataTable name="users" rows={people} search={(p) => `${p.name} ${p.email}`} searchHint="Name or email" empty={<p>No user yet.</p>}
        filters={[{ key: "role", label: "Role", choices: ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], icon: ROLE_ICON[r] })), test: (p, v) => p.role === v }]}
        columns={[
          { key: "name", title: "Person", width: "42%", sort: (p) => p.name, cell: (p) => <span className="flex min-w-0 items-center gap-2.5"><span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-soft text-xs font-semibold">{p.name.replace("Sample ", "").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-xs text-muted">{p.email}</span></span></span> },
          { key: "role", title: "Role", width: "26%", from: "sm", sort: (p) => p.role, cell: (p) => <span><span className="block truncate">{ROLE_LABEL[p.role]}</span><span className="block truncate text-xs text-muted">{orgName(orgs, p.org_id)}</span></span> },
          { key: "active", title: "Can sign in", width: "8rem", sort: (p) => Number(p.active), cell: (p) => <Access on={p.active} name={p.name} what="signing in" onChange={(on) => void act.setPerson(p.id, on)} locked={p.id === me?.id ? "Your own account stays on" : mine(p.org_id) ? undefined : "Another city manages this one"} /> },
        ]} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Add a user" description="The person can sign in at once." closeLabel="Close without adding"
        footer={made ? <Button kind="primary" onClick={() => setOpen(false)}>I have written it down</Button> : <div className="flex gap-2"><Button type="submit" form="add-user" kind="primary">Add this user</Button><Button kind="ghost" onClick={() => setOpen(false)}>Close without adding</Button></div>}>
        {made ? <div><p className="text-pretty">{made.name} can sign in now with this password. It is shown only once.</p><p className="mt-3 w-fit rounded-md bg-soft px-4 py-3 text-xl font-semibold select-all">{made.password}</p></div> : <form id="add-user" noValidate className="grid gap-1" onSubmit={async (e) => {
          e.preventDefault();
          setTried(true);
          if (Object.values(errors).some(Boolean)) return;
          const added = await act.addPerson({ name: form.name.trim(), email: form.email.toLowerCase(), org_id: form.org_id });
          if (!added) return;
          setMade({ name: form.name.trim(), password: added.password });
          toast.success("User added", `${form.name.trim()} can sign in now.`);
        }}>
          <Field label="Name" placeholder="For example: Rahim Uddin" value={form.name} onChange={(e) => set("name")(e.target.value)} error={tried ? errors.name : undefined} />
          <Field type="email" label="Email" placeholder="name@example.com" value={form.email} onChange={(e) => set("email")(e.target.value)} error={tried ? errors.email : undefined} />
          <SelectField label="Role" placeholder="Choose one" value={form.role} onChange={(role) => setForm((f) => ({ ...f, role, org_id: "" }))} choices={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], icon: ROLE_ICON[r] }))} error={tried ? errors.role : undefined} />
          <SelectField label="Organisation" placeholder="Choose one" value={form.org_id} onChange={set("org_id")} choices={fits.map((o) => ({ value: o.id, label: o.name, icon: TYPE_ICON[o.type] }))} error={tried ? errors.org_id : undefined} />
        </form>}
      </Sheet>
    </>
  );
}

type NumberRule = Exclude<keyof Rules, "no_dig_periods">;
const RULE: { key: NumberRule; label: string; hint: string }[] = [
  { key: "clash_distance_m", label: "Clash distance in metres", hint: "Digs closer than this count as the same place" },
  { key: "min_gap_days", label: "Smallest gap in days", hint: "Digging again sooner than this is a clash" },
  { key: "min_shared_length_m", label: "Shared length for a high clash, in metres", hint: "Shorter overlaps count as low" },
  { key: "handover_days", label: "Handover in days", hint: "Time between two crews in one trench" },
  { key: "repair_rate_bdt_per_m2", label: "Repair cost in taka per m²", hint: "A placeholder until the official rate is entered" },
  { key: "ngo_review_hours", label: "Community review in hours", hint: "How long groups can add notes" },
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

export function AuditLog() {
  const audit = useStore((s) => s.audit);
  return (
    <>
      <PageTitle title="Change log" line="Who changed what, and when. Nothing here can be edited." />
      <DataTable name="log" rows={audit} search={(a) => `${a.who} ${a.what} ${a.entity}`} searchHint="Person, action or dig" empty={<p>No change yet.</p>}
        columns={[
          { key: "what", title: "Change", width: "40%", sort: (a) => a.what, cell: (a) => <span><span className="block truncate font-medium">{a.what}</span><span className="block truncate text-xs text-muted">{a.entity}</span></span> },
          { key: "who", title: "Who", width: "28%", from: "sm", sort: (a) => a.who, cell: (a) => a.who },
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
      <DataTable name="ai" rows={rows} search={(r) => `${r.dig ?? ""} ${says(r)}`} searchHint="Dig or answer" empty={<p className="max-w-sm">Nothing yet. Open a dig in the review queue and press “What could go wrong?”.</p>}
        columns={[
          { key: "what", title: "About", width: "30%", sort: (r) => r.feature, cell: (r) => <span><span className="block truncate font-medium">{FEATURE[r.feature]}</span><span className="block truncate text-xs text-muted">{r.dig ?? "Asked on the public site"}</span></span> },
          { key: "said", title: "The AI said", width: "40%", from: "md", cell: (r) => <span title={says(r)} className="block truncate">{says(r)}</span> },
          { key: "decided", title: "A person decided", width: "30%", cell: (r) => r.human_decision ?? <span className="text-muted">{r.feature === "risk" ? "Not decided yet" : "Nothing to decide"}</span> },
          { key: "model", title: "Written by", width: "12rem", from: "xl", cell: (r) => <span><span className="block truncate">{r.used_fallback ? "Fixed rules" : r.model}</span><span className="block text-xs text-muted tabular-nums">{(r.ms / 1000).toFixed(1)} s</span></span> },
        ]} />
    </>
  );
}
