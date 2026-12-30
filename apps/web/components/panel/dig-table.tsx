"use client";
import type { ReactNode } from "react";
import { PURPOSE_ICON, STATUS_ICON, StatusMark } from "@/components/marks";
import { isLate } from "@/lib/core/lifecycle";
import { STATUSES, type Status } from "@/lib/core/types";
import { STATUS_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Dig } from "@/lib/sample/data";
import { CITIES } from "@/lib/places";
import { orgName, useStore } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { showDate } from "@/lib/utils";
import { DataTable, type Column } from "./data-table";
import { DigSheet } from "./dig-sheet";

/** One table of digs for every panel. Opening a row never leaves the list. */
export function DigTable({ rows, role, showOrg, extra, statuses = STATUSES, empty }: { rows: Dig[]; role: "agency" | "ngo" | "city"; showOrg?: boolean; extra?: Column<Dig>; statuses?: readonly Status[]; empty: ReactNode }) {
  const orgs = useStore((s) => s.orgs);
  const place = useStore((s) => s.place);
  const [url, setUrl] = useUrlState();
  const columns: Column<Dig>[] = [
    { key: "dig", title: "Dig", width: "36%", sort: (d) => d.title, cell: (d) => {
      const Mark = PURPOSE_ICON[d.purpose];
      return <div className="flex min-w-0 items-center gap-2.5"><Mark size={20} className="shrink-0" /><div className="min-w-0"><p className="truncate font-medium" title={d.title}>{d.title}</p><p className="truncate text-xs text-muted">{showOrg ? `${orgName(orgs, d.org_id)}, ` : ""}{d.road}{place === "all" ? `, ${CITIES[d.city].name}` : ""}</p></div></div>;
    } },
    { key: "status", title: "Status", width: "10.5rem", sort: (d) => statuses.indexOf(d.status), cell: (d) => <StatusMark status={d.status} late={isLate(d, SAMPLE_TODAY)} /> },
    { key: "dates", title: "Dates", width: "15rem", from: "lg", sort: (d) => d.start_date, cell: (d) => <span className="tabular-nums">{showDate(d.start_date)} – {showDate(d.end_date)}</span> },
    ...(extra ? [extra] : []),
  ];
  return (
    <>
      <DataTable name="digs" rows={rows} columns={columns} search={(d) => `${d.title} ${d.road} ${CITIES[d.city].name} ${orgName(orgs, d.org_id)}`} searchHint="For example: Mirpur Road" empty={empty}
        filters={[{ key: "status", label: "Status", choices: statuses.map((s) => ({ value: s, label: STATUS_LABEL[s], icon: STATUS_ICON[s] })), test: (d, v) => d.status === v }]}
        onOpen={(d) => setUrl({ dig: d.id }, true)} openLabel={(d) => `Open ${d.title}`} />
      <DigSheet id={rows.some((r) => r.id === url.get("dig")) ? url.get("dig") : null} role={role} onClose={() => setUrl({ dig: null })} />
    </>
  );
}
