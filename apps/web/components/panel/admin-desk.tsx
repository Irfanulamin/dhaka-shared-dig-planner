"use client";
import { ROLE_ICON } from "./handoff";
import { areaText } from "@/lib/places";
import { useStore } from "@/lib/store";
import { Empty, GoLink, List, ListRow, Section, type Span } from "./parts";

/** What waits for the super admin. */
export function AdminDesk({ span }: { span: Span }) {
  const requests = useStore((s) => s.requests).filter((r) => r.status === "waiting");
  return (
    <Section span={span} title="Waiting for you" line="New organisations that want to join." action={<GoLink href="/admin/requests" label="Open requests to join" />}>
      {requests.length ? <List className="scroll-thin max-h-[20.5rem] content-start overflow-y-auto">{requests.map((r) => <li key={r.id}><ListRow icon={ROLE_ICON[r.type]} title={r.org_name} line={`${r.person}, ${areaText(r.cities)}`} href={`/admin/requests?request=${r.id}`} /></li>)}</List>
        : <Empty done><p>Every request has an answer.</p></Empty>}
    </Section>
  );
}
