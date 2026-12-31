"use client";
import { WarningOctagon } from "@phosphor-icons/react";
import { useMemo, type ReactNode } from "react";
import { Gantt } from "@/components/charts/gantt";
import { RoadworkMap } from "@/components/map/roadwork-map";
import { PURPOSE_ICON, STATUS_ICON, StatusMark, ToneMark, type Stat } from "@/components/marks";
import { Segmented } from "@/components/ui/segmented";
import { addDays } from "@/lib/core/dates";
import { PURPOSES, STATUSES, type Status } from "@/lib/core/types";
import { PURPOSE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { SAMPLE_TODAY, type Roadwork, type Role } from "@/lib/sample/data";
import { CITIES, viewOf } from "@/lib/places";
import { orgName, toneOf, useStore, type Tone } from "@/lib/store";
import { useUrlState } from "@/lib/use-url-state";
import { DataTable, Pages, type Column, type Filter } from "./data-table";
import { statOf } from "./desk";
import { RoadworkSheet } from "./roadwork-sheet";
import { OrgLogo } from "@/components/ui/avatar";
import { Days, Empty, Round, Section } from "./parts";

const LINES = 20;
const VIEWS = [{ value: "list", label: "List" }, { value: "time", label: "Timeline" }, { value: "map", label: "Map" }];
const TONES: Tone[] = ["late", "working", "planned", "finished", "waiting"];

/** One table of roadworks for every panel. Opening a row never leaves the list. */
export function RoadworkTable({ rows, role, showOrg, extra, statuses = STATUSES, empty, views, filters = [] }: { filters?: Filter<Roadwork>[]; rows: Roadwork[]; role: Role; showOrg?: boolean; extra?: Column<Roadwork>; statuses?: readonly Status[]; empty: ReactNode; /** Also as a timeline and on a map. */ views?: boolean }) {
  const orgs = useStore((s) => s.orgs);
  const place = useStore((s) => s.place);
  const off = useStore((s) => s.rules.no_work_periods);
  const [url, setUrl] = useUrlState();
  const view = (views && url.get("view")) || "list";
  const open = (id: string) => setUrl({ roadwork: id }, true);
  const lines = useMemo(() => rows.map((d) => ({ id: d.id, line: d.line, tone: toneOf(d) })), [rows]);
  const fit = useMemo(() => (rows.length ? rows.map((d) => d.line) : [viewOf(place)]), [rows, place]);
  const columns: Column<Roadwork>[] = [
    { key: "roadwork", title: "Roadwork", width: "40%", sort: (d) => d.title, cell: (d) => <div className="flex min-w-0 items-center gap-3">{showOrg ? <OrgLogo org={orgs.find((o) => o.id === d.org_id)} icon={PURPOSE_ICON[d.purpose]} className="max-sm:hidden" /> : <Round icon={PURPOSE_ICON[d.purpose]} className="max-sm:hidden" />}<div className="min-w-0"><p className="truncate font-medium" title={d.title}>{d.title}</p><p className="truncate text-sm text-muted">{showOrg ? `${orgName(orgs, d.org_id)}, ` : ""}{d.road}{place === "all" ? `, ${CITIES[d.city].name}` : ""}</p></div></div> },
    { key: "status", title: "Status", width: "10rem", sort: (d) => statuses.indexOf(d.status), cell: (d) => <StatusMark stat={statOf(d)} /> },
    { key: "dates", title: "Dates", width: "11.5rem", from: "lg", sort: (d) => d.start_date, cell: (d) => <Days from={d.start_date} to={d.end_date} /> },
    ...(extra ? [extra] : []),
  ];
  const tabs = views ? <Segmented label="View" value={view} onChange={(v) => setUrl({ view: v === "list" ? null : v })} choices={VIEWS} /> : undefined;
  const sorted = [...rows].sort((a, b) => a.start_date.localeCompare(b.start_date));
  // Hundreds of lines at once are too much for a person and for the browser. It opens on the first page with work that is not over yet.
  const pages = Math.max(1, Math.ceil(sorted.length / LINES));
  const now = Math.floor(Math.max(0, sorted.findIndex((d) => d.end_date >= SAMPLE_TODAY && d.status !== "closed")) / LINES) + 1;
  const page = Math.min(pages, Math.max(1, Number(url.get("time.page") ?? now)));
  const part = sorted.slice((page - 1) * LINES, page * LINES);
  const lastDay = part.reduce((day, d) => (d.end_date > day ? d.end_date : day), addDays(SAMPLE_TODAY, 60));
  return (
    <>
      {view === "list" ? (
        <DataTable name="roadworks" rows={rows} columns={columns} extra={tabs} search={(d) => `${d.title} ${d.road} ${CITIES[d.city].name} ${orgName(orgs, d.org_id)}`} searchHint="For example: Mirpur Road" empty={empty}
          filters={[{ key: "status", label: "Status", choices: [...statuses.map((s) => ({ value: s as string, label: STATUS_LABEL[s], icon: STATUS_ICON[s] })), { value: "late", label: "Late", icon: WarningOctagon }], test: (d, v) => (v === "late" ? statOf(d) === "late" : d.status === v) }, ...(role === "agency" ? [] : [{ key: "purpose", label: "Purpose", choices: PURPOSES.map((p) => ({ value: p as string, label: PURPOSE_LABEL[p], icon: PURPOSE_ICON[p] })), test: (d: Roadwork, v: string) => d.purpose === v }]), ...filters]}
          onOpen={(d) => open(d.id)} openLabel={(d) => `Open ${d.title}`} />
      ) : (
        <Section title={view === "time" ? "On a timeline" : "On the map"} line={view === "time" ? "Striped weeks are times without roadworks." : "Press a line to open its roadwork."} action={tabs}>
          {!rows.length ? <Empty>{empty}</Empty> : view === "time" ? (
            <><Gantt from={addDays(part[0]!.start_date < SAMPLE_TODAY ? part[0]!.start_date : SAMPLE_TODAY, -5)} to={addDays(lastDay, 10)} off={off} onPick={open} bars={part.map((d) => ({ id: d.id, name: d.title, icon: PURPOSE_ICON[d.purpose], start: d.start_date, end: statOf(d) === "late" ? SAMPLE_TODAY : d.end_date, stat: statOf(d) }))} />
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">{[...new Set(rows.map(statOf))].map((s: Stat) => <StatusMark key={s} stat={s} className="text-[0.8125rem]" />)}</p>
              {pages > 1 ? <Pages page={page} pages={pages} size={LINES} total={sorted.length} onPage={(p) => setUrl({ "time.page": String(p) })} /> : null}</>
          ) : (
            <><RoadworkMap roadworks={lines} fit={fit} onPick={open} className="h-[min(34rem,62svh)] rounded-[1.125rem]" /><p className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">{TONES.filter((t) => lines.some((l) => l.tone === t)).map((t) => <ToneMark key={t} tone={t} />)}</p></>
          )}
        </Section>
      )}
      <RoadworkSheet id={rows.some((r) => r.id === url.get("roadwork")) ? url.get("roadwork") : null} role={role} onClose={() => setUrl({ roadwork: null })} />
    </>
  );
}
