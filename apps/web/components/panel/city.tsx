"use client";
import { CheckCircle, GitMerge, WarningCircle } from "@phosphor-icons/react";
import { useMemo } from "react";
import { STATUSES, type Status } from "@/lib/core/types";
import type { Dig } from "@/lib/sample/data";
import { labelOf, usePlaceDigs, useStore, type Label } from "@/lib/store";
import { DigTable } from "./dig-table";
import { Kpis, PageTitle, Tag } from "./parts";

const LABEL: Record<Label, string> = { ready: "Ready to approve", merge: "Should be shared", fix: "Needs fixing" };
const LABEL_ICON = { ready: CheckCircle, merge: GitMerge, fix: WarningCircle };
const TODO: readonly Status[] = STATUSES.filter((s) => s !== "draft");

export function Queue() {
  const { rules, merges, pairs } = useStore();
  const digs = usePlaceDigs();
  const rows = useMemo(() => digs.filter((d) => d.status !== "draft").sort((a, b) => TODO.indexOf(a.status) - TODO.indexOf(b.status)), [digs]);
  const agreed = (d: Dig) => merges.some((m) => m.status === "accepted" && m.dig_ids.includes(d.id));
  /** What an agreed shared dig needs is an approval too. */
  const kind = (d: Dig): Label | "" => (d.status !== "in_review" ? "" : agreed(d) ? "ready" : labelOf(d, pairs, rules).label);
  const todo = (d: Dig) => { const k = kind(d); return d.status === "restored" ? "Check the repair" : !k ? "" : agreed(d) ? "Approve the shared roadwork" : LABEL[k]; };
  const kinds = Object.keys(LABEL) as Label[];
  return (
    <>
      <PageTitle title="Review queue" line="Roadworks that wait for a decision come first." action={<Kpis items={kinds.map((k) => ({ name: LABEL[k], value: rows.filter((d) => kind(d) === k).length, href: `/city/queue?roadworks.todo=${k}`, bad: k === "fix" }))} />} />
      <DigTable rows={rows} role="city" showOrg statuses={TODO} empty={<p>No agency has sent a roadwork yet.</p>}
        filters={[{ key: "todo", label: "To do", choices: kinds.map((k) => ({ value: k, label: LABEL[k], icon: LABEL_ICON[k] })), test: (d, v) => kind(d) === v }]}
        extra={{ key: "todo", title: "What to do", width: "13rem", from: "md", sort: todo, cell: (d) => todo(d) ? <Tag tone={kind(d) === "fix" ? "warn" : kind(d) === "merge" ? "page" : "tint"}>{todo(d)}</Tag> : <span className="text-sm text-muted">Nothing</span> }} />
    </>
  );
}

/** Every dig in the country, for the super admin. Deciding stays with the agencies and the city offices. */
export function AllDigs() {
  const rows = usePlaceDigs();
  return (
    <>
      <PageTitle title="All roadworks" line="Look into any roadwork, also drafts. Only its agency and its city office can change it." />
      <DigTable rows={rows} role="admin" showOrg views empty={<p>No agency has added a roadwork yet.</p>} />
    </>
  );
}
