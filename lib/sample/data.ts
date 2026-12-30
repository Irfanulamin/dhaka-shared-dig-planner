/** SIMULATED DATA. Every dig, note and person here is invented. Road shapes come from OpenStreetMap. */
import { mergeOptions, type MergeOption } from "@/lib/core/merge";
import { sharedLengthM } from "@/lib/core/geo";
import type { Line, PlanDig, Point, Purpose, Rules, Status } from "@/lib/core/types";
import roads from "./roads.json";

export const SAMPLE_TODAY = "2026-12-31";

export type Org = { id: string; name: string; type: "agency" | "ngo" | "city"; is_private: boolean; active: boolean };
export type Role = "agency" | "ngo" | "city" | "admin";
export type Person = { id: string; name: string; email: string; org_id: string; role: Role; active: boolean };
export const NOTE_TYPES = ["school", "hospital", "market", "wheelchair", "event"] as const;
export type NoteType = (typeof NOTE_TYPES)[number];
export type Note = { id: string; dig_id: string; type: NoteType; note: string; avoid_from?: string; avoid_to?: string };
export type Step = { at: string; what: string; by: string };
export type Dig = PlanDig & { org_id: string; title: string; road: string; lanes_closed: number; total_lanes: number; reason?: string; history: Step[] };
export type Merge = {
  id: string; dig_ids: string[]; options: MergeOption[]; blocked_by: string[]; chosen: string; shared_length_m: number;
  status: "proposed" | "accepted" | "declined" | "approved"; responses: Record<string, "pending" | "accepted" | "declined">;
};
export type Audit = { id: string; at: string; who: string; what: string; entity: string; before: string; after: string };

export const ORGS: Org[] = [
  { id: "wasa", name: "Dhaka WASA", type: "agency", is_private: false, active: true },
  { id: "titas", name: "Titas Gas", type: "agency", is_private: false, active: true },
  { id: "desco", name: "DESCO", type: "agency", is_private: false, active: true },
  { id: "dpdc", name: "DPDC", type: "agency", is_private: false, active: true },
  { id: "btcl", name: "BTCL", type: "agency", is_private: false, active: true },
  { id: "summit", name: "Summit Communications", type: "agency", is_private: true, active: true },
  { id: "roads", name: "DNCC Roads Division", type: "agency", is_private: false, active: true },
  { id: "pothik", name: "Pothik Forum (invented)", type: "ngo", is_private: false, active: true },
  { id: "dncc", name: "Dhaka North City Corporation", type: "city", is_private: false, active: true },
];

export const PEOPLE: Person[] = [
  { id: "p1", name: "Sample WASA planner", email: "wasa@example.com", org_id: "wasa", role: "agency", active: true },
  { id: "p2", name: "Sample Titas planner", email: "titas@example.com", org_id: "titas", role: "agency", active: true },
  { id: "p3", name: "Sample NGO member", email: "ngo@example.com", org_id: "pothik", role: "ngo", active: true },
  { id: "p4", name: "Sample city officer", email: "city@example.com", org_id: "dncc", role: "city", active: true },
  { id: "p5", name: "Sample super admin", email: "admin@example.com", org_id: "dncc", role: "admin", active: true },
  { id: "p6", name: "Sample former planner", email: "old@example.com", org_id: "btcl", role: "agency", active: false },
];

export const RULES: Rules = {
  clash_distance_m: 20,
  min_gap_days: 180,
  min_shared_length_m: 50,
  handover_days: 2,
  repair_rate_bdt_per_m2: 5000,
  no_dig_periods: [
    { name: "Eid holidays", from: "2027-03-08", to: "2027-03-13" },
    { name: "Monsoon", from: "2027-06-15", to: "2027-09-30" },
  ],
  ngo_review_hours: 72,
};

const ROADS = {
  pragati: "Pragati Sarani", rokeya: "Begum Rokeya Sarani", mirpur: "Mirpur Road",
  satmasjid: "Satmasjid Road", panthapath: "Panthapath", khandakar: "Bir Uttam AK Khandakar Road",
};
type RoadKey = keyof typeof ROADS;

/** The part of a road between two shares of its length, such as 0.2 to 0.4. */
function stretch(key: RoadKey, from: number, to: number): Line {
  const line = roads[key] as Point[];
  const lengths = line.slice(1).map((p, i) => Math.hypot((p[0] - line[i]![0]) * 0.92, p[1] - line[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const at = (share: number): Point => {
    let left = share * total;
    for (let i = 0; i < lengths.length; i++) {
      if (left <= lengths[i]!) {
        const t = left / lengths[i]!;
        const [a, b] = [line[i]!, line[i + 1]!];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }
      left -= lengths[i]!;
    }
    return line.at(-1)!;
  };
  let walked = 0;
  const middle = line.filter((_, i) => {
    if (i > 0) walked += lengths[i - 1]!;
    return walked > from * total && walked < to * total;
  });
  return [at(from), ...middle, at(to)];
}

function across(key: RoadKey, share: number): Line {
  const [a, b] = [stretch(key, share, share + 0.02)[0]!, stretch(key, share, share + 0.02).at(-1)!];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [(-(b[1] - a[1]) / len) * 0.0006, ((b[0] - a[0]) / len) * 0.0006];
  return [[a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny]];
}

type Row = [id: string, org: string, title: string, road: RoadKey, line: Line, purpose: Purpose, depth: number, width: number, lanes: [number, number],
  start: string, end: string, earliest: string, latest: string, status: Status, merge?: string];

const ROWS: Row[] = [
  ["d1", "wasa", "Water main renewal", "pragati", stretch("pragati", 0.42, 0.58), "water", 2.4, 1.5, [2, 6], "2027-02-01", "2027-02-28", "2027-01-15", "2027-05-31", "in_review"],
  ["d2", "titas", "Gas line replacement", "pragati", stretch("pragati", 0.45, 0.6), "gas", 1.5, 1.0, [1, 6], "2027-04-05", "2027-04-28", "2027-01-20", "2027-06-10", "in_review"],
  ["d3", "desco", "33 kV underground cable", "pragati", stretch("pragati", 0.7, 0.8), "power", 1.6, 1.2, [2, 6], "2026-12-05", "2027-01-20", "2026-12-01", "2027-02-10", "digging", "m2"],
  ["d4", "btcl", "Fibre duct in the open trench", "pragati", stretch("pragati", 0.72, 0.8), "internet", 0.9, 0.6, [1, 6], "2027-01-23", "2027-02-06", "2027-01-10", "2027-02-20", "approved", "m2"],
  ["d5", "roads", "Resurfacing after the cable work", "pragati", stretch("pragati", 0.7, 0.8), "road_repair", 0.3, 7, [3, 6], "2027-02-08", "2027-02-20", "2027-02-01", "2027-03-05", "approved", "m2"],
  ["d6", "wasa", "Sewer line repair", "rokeya", stretch("rokeya", 0.1, 0.2), "sewer", 3.2, 1.8, [3, 6], "2026-11-15", "2026-12-24", "2026-11-10", "2027-01-31", "digging"],
  ["d7", "summit", "Fibre to the metro stations", "rokeya", stretch("rokeya", 0.5, 0.62), "internet", 0.9, 0.5, [1, 6], "2027-01-10", "2027-01-20", "2027-01-05", "2027-02-28", "approved"],
  ["d8", "desco", "Transformer feeder cable", "rokeya", stretch("rokeya", 0.7, 0.78), "power", 1.4, 1.0, [1, 6], "2026-11-20", "2026-12-15", "2026-11-15", "2026-12-31", "restored"],
  ["d9", "btcl", "Copper to fibre change", "rokeya", stretch("rokeya", 0.72, 0.8), "internet", 0.9, 0.5, [1, 6], "2027-02-15", "2027-02-25", "2027-02-01", "2027-12-20", "in_review"],
  ["d10", "dpdc", "11 kV cable fault repair", "mirpur", stretch("mirpur", 0.6, 0.66), "power", 1.3, 1.0, [2, 6], "2026-12-20", "2027-01-15", "2026-12-18", "2027-02-15", "digging"],
  ["d11", "wasa", "Storm drain widening", "mirpur", stretch("mirpur", 0.8, 0.86), "drainage", 2.8, 2.0, [2, 6], "2027-01-18", "2027-02-20", "2027-01-10", "2027-04-30", "approved"],
  ["d12", "titas", "Valve station", "mirpur", stretch("mirpur", 0.44, 0.46), "gas", 1.8, 2.0, [1, 6], "2027-04-10", "2027-04-24", "2027-04-01", "2027-06-10", "draft"],
  ["d13", "dpdc", "Substation link", "mirpur", stretch("mirpur", 0.3, 0.36), "power", 1.5, 1.0, [1, 6], "2026-04-01", "2026-04-28", "2026-04-01", "2026-05-31", "closed"],
  ["d14", "summit", "Backbone fibre", "satmasjid", stretch("satmasjid", 0.2, 0.42), "internet", 0.9, 0.5, [1, 4], "2026-12-22", "2027-01-08", "2026-12-20", "2027-01-31", "digging"],
  ["d15", "wasa", "House connections", "satmasjid", stretch("satmasjid", 0.3, 0.5), "water", 1.6, 1.0, [1, 4], "2027-03-20", "2027-04-10", "2027-03-15", "2027-06-10", "draft"],
  ["d16", "titas", "Gas main to the hospital", "panthapath", stretch("panthapath", 0.3, 0.62), "gas", 1.6, 1.0, [2, 6], "2027-01-12", "2027-01-30", "2027-01-05", "2027-03-05", "approved"],
  ["d17", "wasa", "Water line crossing", "panthapath", across("panthapath", 0.5), "water", 2.0, 1.2, [2, 6], "2027-02-10", "2027-02-16", "2027-01-12", "2027-05-31", "in_review"],
  ["d18", "roads", "Safer crossing and signals", "khandakar", stretch("khandakar", 0.1, 0.25), "road_safety", 0.5, 3, [1, 4], "2027-01-05", "2027-01-19", "2027-01-02", "2027-02-28", "approved"],
  ["d19", "desco", "Street light cable", "khandakar", stretch("khandakar", 0.6, 0.75), "power", 0.8, 0.5, [1, 4], "2026-05-02", "2026-05-20", "2026-05-01", "2026-06-10", "closed"],
  ["d20", "btcl", "Manhole repair", "khandakar", stretch("khandakar", 0.4, 0.45), "internet", 1.2, 1.5, [1, 4], "2026-12-28", "2027-01-06", "2026-12-26", "2027-01-31", "digging"],
];

const PATH: Partial<Record<Status, string[]>> = {
  draft: ["Draft saved"], in_review: ["Draft saved", "Sent for review"], approved: ["Sent for review", "Approved"],
  digging: ["Sent for review", "Approved", "Digging started"], restored: ["Approved", "Digging started", "Road restored"],
  closed: ["Approved", "Digging started", "Road restored", "Closed"],
};

export const DIGS: Dig[] = ROWS.map(([id, org_id, title, road, line, purpose, depth_m, width_m, lanes, start_date, end_date, earliest_start, latest_end, status, merge_id]) => ({
  id, org_id, title, road: ROADS[road], line, purpose, depth_m, width_m, lanes_closed: lanes[0], total_lanes: lanes[1],
  start_date, end_date, earliest_start, latest_end, status, merge_id: merge_id ?? null,
  history: (PATH[status] ?? []).map((what) => ({ at: status === "closed" ? end_date : "2026-12-18", what, by: what === "Approved" || what === "Closed" ? "City officer" : "Agency planner" })),
}));

export const NOTES: Note[] = [
  { id: "n1", dig_id: "d1", type: "school", note: "A school gate opens onto this side. Keep a safe path at 8 AM and 2 PM.", avoid_from: "2027-02-14", avoid_to: "2027-02-25" },
  { id: "n2", dig_id: "d16", type: "hospital", note: "Ambulances use this lane. One lane must stay open at all hours." },
  { id: "n3", dig_id: "d10", type: "wheelchair", note: "The footpath ramp is blocked. A flat board over the trench would help." },
];

export function planMerge(id: string, digs: Dig[], notes: Note[], rules: Rules): Merge {
  const shared = sharedLengthM(digs[0]!.line, digs[1]!.line, rules.clash_distance_m);
  const avoid = notes.filter((n) => n.avoid_from && n.avoid_to && digs.some((d) => d.id === n.dig_id)).map((n) => ({ from: n.avoid_from!, to: n.avoid_to! }));
  const { options, blocked_by } = mergeOptions(digs, shared, rules, avoid, SAMPLE_TODAY);
  return {
    id, dig_ids: digs.map((d) => d.id), options, blocked_by, chosen: options[0]?.id ?? "", shared_length_m: shared, status: "proposed",
    responses: Object.fromEntries(digs.map((d) => [d.id, "pending" as const])),
  };
}

export const MERGES: Merge[] = [planMerge("m1", [DIGS[0]!, DIGS[1]!], NOTES, RULES)];

export const AUDIT: Audit[] = [
  { id: "a1", at: "2026-12-30 16:20", who: "Sample city officer", what: "Approved", entity: "Fibre to the metro stations", before: "In review", after: "Approved" },
  { id: "a2", at: "2026-12-29 11:05", who: "Sample super admin", what: "Rule changed", entity: "Handover days", before: "3", after: "2" },
  { id: "a3", at: "2026-12-28 09:12", who: "Sample WASA planner", what: "Sent for review", entity: "Water main renewal", before: "Draft", after: "In review" },
];
