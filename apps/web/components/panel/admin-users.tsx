"use client";
import { Eye, Password, UserPlus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar, OrgLogo } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { Tip } from "@/components/ui/tooltip";
import { DEMO } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/labels";
import type { Person, Role } from "@/lib/sample/data";
import { areaText } from "@/lib/places";
import { act, lookAs, orgName, useStore, worksIn } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { Access, OnePassword } from "./admin-parts";
import { DataTable } from "./data-table";
import { ROLE_ICON } from "./handoff";
import { when } from "./desk";
import { PageTitle, Rows, Stamp } from "./parts";

const ROLES = Object.keys(ROLE_LABEL) as Role[];
const HOME: Record<Role, string> = { agency: "/agency", city: "/city", admin: "/admin" };
const lockOf = (p: Person, me?: string) => (p.id === me ? "Your own account stays on" : Object.values(DEMO).includes(p.email) ? "Everybody uses this sample account, so it stays on" : undefined);

function Details({ person: p, open, onClose }: { person: Person; open: boolean; onClose: () => void }) {
  const { orgs, me, audit } = useStore();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const org = orgs.find((o) => o.id === p.org_id);
  const did = audit.filter((a) => a.who === p.name).slice(0, 5);
  const sample = !p.id.startsWith("p-");
  return (
    <Sheet desk open={open} onClose={onClose} title={p.name} description={`${ROLE_LABEL[p.role]}, ${org?.name ?? ""}`} closeLabel="Close the user"
      footer={p.id === me?.id ? <p className="text-sm text-muted">This is you.</p> : <div className="flex flex-wrap items-center gap-2">
        {p.role === "admin" ? null : <Tip text="See the planner as this person, without changing anything"><Button kind="primary" onClick={() => { setProblem(""); setAsking(true); }} disabled={asking}><Eye size={16} />See what they see</Button></Tip>}
        <Tip text={sample ? "The sample accounts share one password" : "The old password stops working"}><span><Button disabled={sample} onClick={async () => { const made = await act.newPassword(p.id); if (made) setPassword(made.password); }}><Password size={16} />Make a new password</Button></span></Tip>
      </div>}>
      <Rows items={[
        { name: "Email", value: <span className="break-all">{p.email}</span> }, { name: "Role", value: ROLE_LABEL[p.role] }, { name: "Organisation", value: org ? <span className="flex items-center gap-2.5"><OrgLogo org={org} icon={ROLE_ICON[org.type]} className="size-8" /><span className="min-w-0">{org.name}</span></span> : "None" },
        { name: "Works in", value: org ? areaText(org.cities) : "Nowhere" }, { name: "Last sign-in", value: p.last_sign_in ? <Stamp at={p.last_sign_in} /> : "Never" },
        { name: "Can sign in", value: <Access on={p.active} name={p.name} what="signing in" onChange={(on) => void act.setPerson(p.id, on)} locked={lockOf(p, me?.id)} /> },
      ]} />
      <div className="mt-4 min-h-40">
        {password ? <OnePassword name={p.name} email={p.email} password={password} /> : asking ? (
          <form className="rounded-2xl bg-soft p-4" onSubmit={async (e) => {
            e.preventDefault();
            if (reason.trim().length < 5) return setProblem("Say in a few words why you look");
            try { const seen = await lookAs(p.id, reason.trim()); router.push(HOME[seen.role]); } catch (error) { setProblem((error as Error).message); }
          }}>
            <Field label="Why do you look?" placeholder="For example: they cannot find their roadwork" value={reason} maxLength={200} onChange={(e) => { setReason(e.target.value); setProblem(""); }} error={problem || undefined} hint="Your reason goes into the change log. It ends after 15 minutes." />
            <div className="mt-1 flex gap-2"><Button type="submit" kind="primary">Start looking</Button><Button kind="ghost" onClick={() => setAsking(false)}>Do not look</Button></div>
          </form>
        ) : (
          <><h3 className="font-semibold">What they did last</h3>{did.length ? <ol className="mt-1 divide-y text-sm">{did.map((a) => <li key={a.id} className="py-2.5"><p className="font-medium">{a.what}</p><p className="truncate text-muted tabular-nums">{a.entity}, {when(a.at)}</p></li>)}</ol> : <p className="mt-1 text-sm text-muted">Nothing in the change log yet.</p>}</>
        )}
      </div>
    </Sheet>
  );
}

const BLANK = { name: "", email: "", role: "", org_id: "" };
export function Users() {
  const { people: all, orgs, place, me } = useStore();
  const people = all.filter((p) => worksIn(orgs, p.org_id, place));
  const [url, setUrl] = useUrlState();
  const id = url.get("user");
  const [last, setLast] = useState(id);
  if (id && id !== last) setLast(id);
  const shown = all.find((p) => p.id === (id ?? last));
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState<{ name: string; email: string; password: string } | null>(null);
  const [form, setForm] = useState(BLANK);
  const [tried, setTried] = useState(false);
  const errors = {
    name: form.name.trim().length < 2 ? "Type the person's name" : undefined,
    email: !/^\S+@\S+\.\S+$/.test(form.email) ? "Add an email like name@example.com" : all.some((p) => p.email === form.email.toLowerCase()) && !made ? "This email already has an account" : undefined,
    role: form.role ? undefined : "Choose what this person may do", org_id: form.org_id ? undefined : "Choose where this person works",
  };
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  return (
    <>
      <PageTitle title="Users" line="Who can sign in, and what each person may do." action={<Tip text="Make an account for somebody"><Button kind="primary" onClick={() => { setForm(BLANK); setTried(false); setMade(null); setOpen(true); }}><UserPlus size={16} />Add a user</Button></Tip>} />
      <DataTable name="users" rows={people} search={(p) => `${p.name} ${p.email} ${orgName(orgs, p.org_id)}`} searchHint="Name, email or office" empty={<p>No user yet.</p>}
        onOpen={(p) => setUrl({ user: p.id }, true)} openLabel={(p) => `Open ${p.name}`}
        filters={[{ key: "role", label: "Role", choices: ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], icon: ROLE_ICON[r] })), test: (p, v) => p.role === v }]}
        columns={[
          { key: "name", title: "Person", width: "36%", sort: (p) => p.name, cell: (p) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={p.name} picture={p.picture} /><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-xs text-muted">{p.email}</span></span></span> },
          { key: "role", title: "Role", width: "26%", from: "md", sort: (p) => p.role, cell: (p) => <span><span className="block truncate">{ROLE_LABEL[p.role]}</span><span className="block truncate text-xs text-muted">{orgName(orgs, p.org_id)}</span></span> },
          { key: "seen", title: "Last sign-in", width: "11rem", from: "lg", sort: (p) => p.last_sign_in ?? "", cell: (p) => p.last_sign_in ? <Stamp at={p.last_sign_in} /> : <span className="text-muted">Never</span> },
          { key: "active", title: "Can sign in", width: "8rem", sort: (p) => Number(p.active), cell: (p) => <Access on={p.active} name={p.name} what="signing in" onChange={(on) => void act.setPerson(p.id, on)} locked={lockOf(p, me?.id)} /> },
        ]} />
      {shown ? <Details key={shown.id} person={shown} open={Boolean(id)} onClose={() => setUrl({ user: null })} /> : null}
      <Sheet desk open={open} onClose={() => setOpen(false)} title="Add a user" description="The person can sign in at once." closeLabel="Close without adding"
        footer={made ? <Button kind="primary" onClick={() => setOpen(false)}>I have passed it on</Button> : <div className="flex gap-2"><Button type="submit" form="add-user" kind="primary">Add this user</Button><Button kind="ghost" onClick={() => setOpen(false)}>Close without adding</Button></div>}>
        {made ? <OnePassword {...made} /> : <form id="add-user" noValidate className="grid gap-1" onSubmit={async (e) => {
          e.preventDefault();
          setTried(true);
          if (Object.values(errors).some(Boolean)) return;
          const person = { name: form.name.trim(), email: form.email.toLowerCase(), org_id: form.org_id };
          const added = await act.addPerson(person);
          if (added) setMade({ ...person, password: added.password });
        }}>
          <Field label="Name" placeholder="For example: Rahim Uddin" value={form.name} maxLength={80} onChange={(e) => set("name")(e.target.value)} error={tried ? errors.name : undefined} />
          <Field type="email" label="Email" placeholder="name@example.com" value={form.email} onChange={(e) => set("email")(e.target.value)} error={tried ? errors.email : undefined} hint="This is a demo, so use an invented one" />
          <SelectField label="Role" placeholder="Choose one" value={form.role} onChange={(role) => setForm((f) => ({ ...f, role, org_id: "" }))} choices={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r], icon: ROLE_ICON[r] }))} error={tried ? errors.role : undefined} />
          <SelectField label="Organisation" placeholder="Choose one" value={form.org_id} onChange={set("org_id")} choices={orgs.filter((o) => !form.role || o.type === form.role).map((o) => ({ value: o.id, label: o.name, icon: ROLE_ICON[o.type] }))} error={tried ? errors.org_id : undefined} />
        </form>}
      </Sheet>
    </>
  );
}
