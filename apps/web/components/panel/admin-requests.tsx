"use client";
import { CheckCircle, Clock, XCircle, type Icon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { ORG_LABEL, ROLE_LABEL } from "@/lib/labels";
import type { JoinRequest } from "@/lib/sample/data";
import { areaText } from "@/lib/places";
import { act, useStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { useUrlState } from "@/lib/use-url-state";
import { stampOf } from "@/lib/utils";
import { OnePassword } from "./admin-parts";
import { DataTable } from "./data-table";
import { ROLE_ICON } from "./handoff";
import { PageTitle, Round, Rows, Stamp, Tag } from "./parts";

const STATUS: Record<JoinRequest["status"], { label: string; icon: Icon; tone: "warn" | "tint" | "page" }> = {
  waiting: { label: "Waiting for you", icon: Clock, tone: "warn" }, approved: { label: "Joined", icon: CheckCircle, tone: "tint" }, rejected: { label: "Turned down", icon: XCircle, tone: "page" },
};
const State = ({ status }: { status: JoinRequest["status"] }) => { const s = STATUS[status]; return <Tag tone={s.tone}><s.icon size={16} />{s.label}</Tag>; };

function Answer({ request: r, open, onClose }: { request: JoinRequest; open: boolean; onClose: () => void }) {
  const [made, setMade] = useState<{ password: string } | null>(null);
  const [no, setNo] = useState(false);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const short = reason.trim().length < 5;
  return (
    <Sheet desk open={open} onClose={onClose} title={r.org_name} description={`Asked on ${stampOf(r.at).day}, ${stampOf(r.at).time}`} closeLabel="Close the request" footer={made ? <Button kind="primary" onClick={onClose}>I have passed it on</Button> : r.status !== "waiting" ? <p className="text-sm text-muted">{r.status === "approved" ? "This organisation has joined." : "This request was turned down."}</p> : no ? (
      <div className="flex flex-wrap gap-2"><Button className="text-late" onClick={async () => { setTried(true); if (short || !(await act.answerRequest(r.id, false, reason.trim()))) return; setNo(false); toast.info("Turned down", `${r.org_name} cannot use the planner.`); }}>Turn it down</Button><Button kind="ghost" onClick={() => setNo(false)}>Keep it waiting</Button></div>
    ) : <div className="flex flex-wrap gap-2"><ConfirmButton label="Let them join" done="Joined" onConfirm={async () => { const done = await act.answerRequest(r.id, true); if (done?.password) setTimeout(() => setMade({ password: done.password! }), 900); return done; }} /><Button className="text-late" onClick={() => setNo(true)}>Turn it down</Button></div>}>
      <State status={r.status} />
      {r.why ? <p className="mt-4 text-lg text-pretty">“{r.why}”</p> : null}
      <div className="mt-4"><Rows items={[
        { name: "Kind", value: `${ORG_LABEL[r.type]}${r.is_private ? ", private company" : ""}` }, { name: "Works in", value: areaText(r.cities) },
        { name: "First person", value: r.person }, { name: "Email", value: <span className="break-all">{r.email}</span> }, { name: "Will become", value: ROLE_LABEL[r.type] },
        ...(r.answer ? [{ name: "Your answer", value: r.answer }] : []),
      ]} /></div>
      <div className="mt-5 min-h-36">
        {made ? <OnePassword name={r.person} email={r.email} password={made.password} /> : no ? <TextArea label="Why not?" placeholder="For example: the licence number is missing" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} error={tried && short ? "Say in a few words why not" : undefined} hint="It is kept with the request and in the change log" />
          : r.status === "waiting" ? <p className="text-sm text-pretty text-muted">A yes makes the organisation and the first account at once. You then see its password one time.</p> : null}
      </div>
    </Sheet>
  );
}

export function Requests() {
  const requests = useStore((s) => s.requests);
  const [url, setUrl] = useUrlState();
  const id = url.get("request");
  const [last, setLast] = useState(id);
  if (id && id !== last) setLast(id);
  const shown = requests.find((r) => r.id === (id ?? last));
  return (
    <>
      <PageTitle title="Requests to join" line="New organisations ask on the public page. Nobody gets in before you say yes." />
      <DataTable name="requests" rows={requests} search={(r) => `${r.org_name} ${r.person} ${r.email}`} searchHint="Organisation or person" empty={<p>Nobody has asked yet.</p>}
        filters={[{ key: "status", label: "Answer", choices: (Object.keys(STATUS) as JoinRequest["status"][]).map((s) => ({ value: s, label: STATUS[s].label, icon: STATUS[s].icon })), test: (r, v) => r.status === v }]}
        onOpen={(r) => setUrl({ request: r.id }, true)} openLabel={(r) => `Open the request of ${r.org_name}`}
        columns={[
          { key: "name", title: "Organisation", width: "42%", sort: (r) => r.org_name, cell: (r) => { const Mark = ROLE_ICON[r.type]; return <span className="flex min-w-0 items-center gap-2.5"><Round icon={Mark} className="max-sm:hidden" /><span className="min-w-0"><span className="block truncate font-medium">{r.org_name}</span><span className="block truncate text-xs text-muted">{ORG_LABEL[r.type]}, {areaText(r.cities)}</span></span></span>; } },
          { key: "person", title: "First person", width: "28%", from: "md", sort: (r) => r.person, cell: (r) => <span><span className="block truncate">{r.person}</span><span className="block truncate text-xs text-muted">{r.email}</span></span> },
          { key: "status", title: "Answer", width: "11rem", sort: (r) => r.status, cell: (r) => <State status={r.status} /> },
          { key: "at", title: "Asked", width: "10rem", from: "lg", sort: (r) => r.at, cell: (r) => <Stamp at={r.at} /> },
        ]} />
      {shown ? <Answer key={shown.id} request={shown} open={Boolean(id)} onClose={() => setUrl({ request: null })} /> : null}
    </>
  );
}
