"use client";
import { usePlaceDigs, useStore } from "@/lib/store";
import { Desk } from "./desk";
import { DigTable } from "./dig-table";
import { PageTitle } from "./parts";

const OPEN = ["in_review", "approved", "digging", "restored"] as const;

export function NgoDigs() {
  const notes = useStore((s) => s.notes);
  const digs = usePlaceDigs();
  const rows = digs.filter((d) => (OPEN as readonly string[]).includes(d.status));
  return (
    <>
      <PageTitle title="Digs to review" line="Tell the city what people near the road need, such as a free ramp or a date to avoid." />
      <Desk role="ngo" />
      <DigTable rows={rows} role="ngo" showOrg statuses={OPEN} empty={<p>No dig is open for review right now.</p>}
        extra={{ key: "notes", title: "Notes", width: "6rem", from: "sm", sort: (d) => notes.filter((n) => n.dig_id === d.id).length, cell: (d) => <span className="tabular-nums">{notes.filter((n) => n.dig_id === d.id).length || "None"}</span> }} />
    </>
  );
}
