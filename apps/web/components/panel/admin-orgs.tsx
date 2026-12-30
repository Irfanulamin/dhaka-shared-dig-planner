"use client";
import { Plus } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CityPicks } from "@/components/ui/city-picks";
import { Field, SelectField, Toggle } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { Tip } from "@/components/ui/tooltip";
import { count, ORG_LABEL } from "@/lib/labels";
import type { City } from "@/lib/places";
import type { Org, Role } from "@/lib/sample/data";
import { act, useStore, worksIn } from "@/lib/store";
import { toast } from "@/lib/toast";
import { useUrlState } from "@/lib/use-url-state";
import { Access, citiesText } from "./admin-parts";
import { DataTable } from "./data-table";
import { ROLE_ICON } from "./handoff";
import { PageTitle, Rows } from "./parts";

const KINDS = (["agency", "city"] as const).map((t) => ({ value: t, label: ORG_LABEL[t], icon: ROLE_ICON[t] }));
/** The accounts on the sign-in page belong to these, so everybody can always try the planner. */
const KEPT: Record<string, string> = { wasa: "A sample account belongs here, so it stays on", "office-dhaka": "A sample account belongs here, so it stays on", national: "Your own organisation stays on" };
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

function Edit({ org, open, onClose }: { org: Org; open: boolean; onClose: () => void }) {
  const { people, digs } = useStore();
  const [name, setName] = useState(org.name);
  const [cities, setCities] = useState<City[]>([...org.cities]);
  const [tried, setTried] = useState(false);
  const changes = Number(name.trim() !== org.name) + Number(!same(cities, org.cities));
  const wrong = { name: name.trim().length < 2 ? "Type the name of the organisation" : undefined, cities: cities.length ? undefined : "Choose at least one city" };
  const theirs = people.filter((p) => p.org_id === org.id);
  return (
    <Sheet open={open} onClose={onClose} title={org.name} description={`${ORG_LABEL[org.type]}${org.is_private ? ", private company" : ""}`} closeLabel="Close the organisation"
      footer={<div className="flex flex-wrap items-center justify-end gap-2"><p className="mr-auto text-sm text-muted tabular-nums">{changes ? count(changes, "change") : "Nothing changed"}</p><Button disabled={!changes} onClick={() => { setName(org.name); setCities([...org.cities]); }}>Put back</Button><Button type="submit" form="edit-org" kind="primary" disabled={!changes}>Save</Button></div>}>
      <form id="edit-org" noValidate className="grid gap-1" onSubmit={async (e) => {
        e.preventDefault();
        setTried(true);
        if (wrong.name || wrong.cities) return;
        if (await act.setOrg(org.id, { name: name.trim(), ...(org.type === "agency" ? { cities } : {}) })) toast.success("Organisation saved", `${name.trim()}, ${citiesText(cities)}`);
      }}>
        <Field label="Name" placeholder="For example: Jamuna Gas" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} error={tried ? wrong.name : undefined} hint={name.trim() !== org.name ? `Before: ${org.name}` : undefined} />
        <CityPicks value={cities} onChange={setCities} locked={org.type !== "agency"} error={tried ? wrong.cities : undefined} hint={org.type !== "agency" ? "Only an agency can work in other cities" : same(cities, org.cities) ? "It can plan digs in these cities" : `Before: ${citiesText(org.cities)}`} />
      </form>
      <h3 className="mt-4 border-t pt-4 font-semibold">What it has here</h3>
      <Rows items={[{ name: "Digs", value: digs.filter((d) => d.org_id === org.id).length || "None" }, { name: "Accounts", value: theirs.length ? <ul>{theirs.map((p) => <li key={p.id}>{p.name}{p.active ? "" : ", switched off"}</li>)}</ul> : "None" }]} />
    </Sheet>
  );
}

const BLANK = { name: "", type: "", is_private: false, cities: [] as City[] };
export function Orgs() {
  const { orgs: all, people, place, me } = useStore();
  const orgs = all.filter((o) => worksIn(all, o.id, place));
  const [url, setUrl] = useUrlState();
  const id = url.get("org");
  const [last, setLast] = useState(id);
  if (id && id !== last) setLast(id);
  const shown = all.find((o) => o.id === (id ?? last));
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [tried, setTried] = useState(false);
  const wrong = {
    name: form.name.trim().length < 2 ? "Type the name of the organisation" : all.some((o) => o.name.toLowerCase() === form.name.trim().toLowerCase()) ? "This organisation is already here" : undefined,
    type: form.type ? undefined : "Choose what it does", cities: form.cities.length ? undefined : "Choose at least one city",
  };
  return (
    <>
      <PageTitle title="Organisations" line="Every agency and city office that uses the planner." action={<Tip text="Add one without a request"><Button kind="primary" onClick={() => { setForm(BLANK); setTried(false); setAdding(true); }}><Plus size={16} />Add an organisation</Button></Tip>} />
      <DataTable name="orgs" rows={orgs} search={(o) => `${o.name} ${citiesText(o.cities)}`} searchHint="For example: DESCO" empty={<p>No organisation yet.</p>}
        onOpen={(o) => setUrl({ org: o.id }, true)} openLabel={(o) => `Open ${o.name}`}
        filters={[{ key: "type", label: "Kind", choices: (Object.keys(ORG_LABEL) as Role[]).map((t) => ({ value: t, label: ORG_LABEL[t], icon: ROLE_ICON[t] })), test: (o, v) => o.type === v }]}
        columns={[
          { key: "name", title: "Name", width: "45%", sort: (o) => o.name, cell: (o) => { const Mark = ROLE_ICON[o.type]; return <span className="flex min-w-0 items-center gap-2.5"><Mark size={20} className="shrink-0" /><span className="min-w-0"><span className="block truncate font-medium">{o.name}</span><span className="block truncate text-xs text-muted">{ORG_LABEL[o.type]}{o.is_private ? ", private company" : ""}, {citiesText(o.cities)}</span></span></span>; } },
          { key: "users", title: "Accounts", width: "7rem", from: "md", sort: (o) => people.filter((p) => p.org_id === o.id).length, cell: (o) => <span className="tabular-nums">{people.filter((p) => p.org_id === o.id).length}</span> },
          { key: "active", title: "Can sign in", width: "8rem", sort: (o) => Number(o.active), cell: (o) => <Access on={o.active} name={o.name} what="signing in for everybody here" onChange={(on) => void act.setOrg(o.id, { on })} locked={o.id === me?.org_id ? "Your own organisation stays on" : KEPT[o.id]} /> },
        ]} />
      {shown ? <Edit key={`${shown.id} ${shown.name} ${shown.cities.join()}`} org={shown} open={Boolean(id)} onClose={() => setUrl({ org: null })} /> : null}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add an organisation" description="Give it an account afterwards, under Users." closeLabel="Close without adding"
        footer={<div className="flex gap-2"><Button type="submit" form="add-org" kind="primary">Add it</Button><Button kind="ghost" onClick={() => setAdding(false)}>Close without adding</Button></div>}>
        <form id="add-org" noValidate className="grid gap-1" onSubmit={async (e) => {
          e.preventDefault();
          setTried(true);
          if (Object.values(wrong).some(Boolean) || !(await act.addOrg({ ...form, name: form.name.trim() }))) return;
          setAdding(false);
          toast.success("Organisation added", `${form.name.trim()} still needs an account.`);
        }}>
          <Field label="Name" placeholder="For example: Jamuna Gas" value={form.name} maxLength={80} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={tried ? wrong.name : undefined} />
          <SelectField label="Kind" placeholder="Choose one" value={form.type} onChange={(type) => setForm((f) => ({ ...f, type, is_private: false, cities: type === "city" ? f.cities.slice(0, 1) : f.cities }))} choices={KINDS} error={tried ? wrong.type : undefined} hint={form.type === "city" ? "It decides about the roads of one city" : "An agency digs, a city office decides"} />
          <CityPicks label={form.type === "city" ? "City" : "Cities"} single={form.type === "city"} value={form.cities} onChange={(cities) => setForm((f) => ({ ...f, cities }))} error={tried ? wrong.cities : undefined} />
          <div className="flex min-h-11 items-center gap-3 text-sm"><Toggle on={form.is_private} label="Private company" onChange={(is_private) => setForm((f) => ({ ...f, is_private: f.type !== "city" && is_private }))} />Private company</div>
        </form>
      </Sheet>
    </>
  );
}
