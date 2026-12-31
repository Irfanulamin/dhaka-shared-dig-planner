"use client";
import { CheckCircle, GitMerge, WarningCircle } from "@phosphor-icons/react";
import { useMemo } from "react";
import { STATUSES, type Status } from "@/lib/core/types";
import type { Roadwork } from "@/lib/sample/data";
import { labelOf, usePlaceRoadworks, useStore, type Label } from "@/lib/store";
import { RoadworkTable } from "./roadwork-table";
import { Kpis, PageTitle, Tag } from "./parts";

const LABEL: Record<Label, string> = { ready: "Ready to approve", merge: "Should be shared", fix: "Needs fixing" };
const LABEL_ICON = { ready: CheckCircle, merge: GitMerge, fix: WarningCircle };
const TODO: readonly Status[] = STATUSES.filter((s) => s !== "draft");

export function Queue() {
  const { rules, merges, pairs } = useStore();
  const roadworks = usePlaceRoadworks();
  const rows = useMemo(() => roadworks.filter((d) => d.status !== "draft").sort((a, b) => TODO.indexOf(a.status) - TODO.indexOf(b.status)), [roadworks]);
  const agreed = (d: Roadwork) => merges.some((m) => m.status === "accepted" && m.roadwork_ids.includes(d.id));
  /** What an agreed shared roadwork needs is an approval too. */
  const kind = (d: Roadwork): Label | "" => (d.status !== "in_review" ? "" : agreed(d) ? "ready" : labelOf(d, pairs, rules).label);
  const todo = (d: Roadwork) => { const k = kind(d); return d.status === "restored" ? "Check the repair" : !k ? "" : agreed(d) ? "Approve the shared roadwork" : LABEL[k]; };
  const kinds = Object.keys(LABEL) as Label[];
  return (
    <>
      <PageTitle title="Review queue" line="Roadworks that wait for a decision come first." action={<Kpis items={kinds.map((k) => ({ name: LABEL[k], value: rows.filter((d) => kind(d) === k).length, href: `/city/queue?roadworks.todo=${k}`, bad: k === "fix" }))} />} />
      <RoadworkTable rows={rows} role="city" showOrg statuses={TODO} empty={<p>No agency has sent a roadwork yet.</p>}
        filters={[{ key: "todo", label: "To do", choices: kinds.map((k) => ({ value: k, label: LABEL[k], icon: LABEL_ICON[k] })), test: (d, v) => kind(d) === v }]}
        extra={{ key: "todo", title: "What to do", width: "13rem", from: "md", sort: todo, cell: (d) => todo(d) ? <Tag tone={kind(d) === "fix" ? "warn" : kind(d) === "merge" ? "page" : "tint"}>{todo(d)}</Tag> : <span className="text-sm text-muted">Nothing</span> }} />
    </>
  );
}

/** Every roadwork in the country, for the super admin. Deciding stays with the agencies and the city offices. */
export function AllRoadworks() {
  const rows = usePlaceRoadworks();
  return (
    <>
      <PageTitle title="All roadworks" line="Look into any roadwork, also drafts. Only its agency and its city office can change it." />
      <RoadworkTable rows={rows} role="admin" showOrg views empty={<p>No agency has added a roadwork yet.</p>} />
    </>
  );
}
