/** SIMULATED DATA. Every dig, note and person here is invented. Road shapes come from OpenStreetMap. */
import { mergeOptions, type MergeOption } from "@/lib/core/merge";
import { sharedLengthM } from "@/lib/core/geo";
import { fromDay, toDay } from "@/lib/core/dates";
import type { Line, PlanDig, Point, Purpose, Rules, Status } from "@/lib/core/types";
import roads from "./roads.json";

export const SAMPLE_TODAY = "2026-12-31";

export type Org = { id: string; name: string; type: "agency" | "ngo" | "city"; is_private: boolean; active: boolean };
export type Role = "agency" | "ngo" | "city";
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
export type Audit = { id: string; at: string; role: Role; dig_id?: string; who: string; what: string; entity: string; before: string; after: string };

export const ORGS: Org[] = [
  { id: "wasa", name: "Dhaka WASA", type: "agency", is_private: false, active: true },
  { id: "titas", name: "Titas Gas", type: "agency", is_private: false, active: true },
  { id: "desco", name: "DESCO", type: "agency", is_private: false, active: true },
  { id: "dpdc", name: "DPDC", type: "agency", is_private: false, active: true },
  { id: "btcl", name: "BTCL", type: "agency", is_private: false, active: true },
  { id: "summit", name: "Summit Communications", type: "agency", is_private: true, active: true },
  { id: "roads", name: "DNCC Roads Division", type: "agency", is_private: false, active: true },
  { id: "metro", name: "Metro Rail Authority", type: "agency", is_private: false, active: true },
  { id: "pothik", name: "Pothik Forum (invented)", type: "ngo", is_private: false, active: true },
  { id: "chaka", name: "Wheels for All (invented)", type: "ngo", is_private: false, active: true },
  { id: "dncc", name: "Dhaka North City Corporation", type: "city", is_private: false, active: true },
];

const person = (id: string, name: string, org_id: string, role: Role, active = true): Person => ({ id, name: `Sample ${name}`, email: `${id}@example.com`, org_id, role, active });
export const PEOPLE: Person[] = [
  person("wasa", "WASA planner", "wasa", "agency"), person("titas", "Titas planner", "titas", "agency"), person("community", "community member", "pothik", "ngo"), person("city", "city officer", "dncc", "city"),
  person("wasa2", "WASA site engineer", "wasa", "agency"), person("desco", "DESCO planner", "desco", "agency"), person("dpdc", "DPDC planner", "dpdc", "agency"), person("btcl", "BTCL planner", "btcl", "agency"),
  person("summit", "Summit planner", "summit", "agency"), person("roads", "road engineer", "roads", "agency"), person("metro", "metro planner", "metro", "agency"), person("wheels", "wheelchair user group lead", "chaka", "ngo"),
  person("city2", "second city officer", "dncc", "city"), person("old", "former BTCL planner", "btcl", "agency", false),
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
  crdatta: "Bir Uttam CR Datta Road", zia: "Bir Uttam Ziaur Rahman Road", mirpur14: "Mirpur 14 Road",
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

  // Waiting for a decision
  ["d21", "desco", "Feeder cable to the clinic", "mirpur", stretch("mirpur", 0.1, 0.18), "power", 1.5, 1.0, [2, 6], "2027-02-08", "2027-02-26", "2027-01-15", "2027-05-31", "in_review", "m3"],
  ["d22", "btcl", "Fibre beside the feeder", "mirpur", stretch("mirpur", 0.11, 0.18), "internet", 0.9, 0.5, [1, 6], "2027-04-12", "2027-04-23", "2027-01-20", "2027-06-05", "in_review", "m3"],
  ["d23", "titas", "Riser repair", "zia", stretch("zia", 0.1, 0.35), "gas", 1.4, 0.9, [1, 4], "2027-01-25", "2027-02-05", "2027-01-15", "2027-03-05", "in_review"],
  ["d24", "roads", "Raised crossings by the school", "mirpur14", stretch("mirpur14", 0.1, 0.25), "road_safety", 0.4, 4, [1, 4], "2027-01-20", "2027-01-31", "2027-01-15", "2027-05-31", "in_review"],
  ["d25", "wasa", "Sewer link to the pump station", "crdatta", stretch("crdatta", 0.2, 0.5), "sewer", 3.0, 1.6, [2, 4], "2027-02-15", "2027-03-05", "2027-01-20", "2027-06-10", "in_review"],
  ["d26", "dpdc", "Transformer link", "crdatta", stretch("crdatta", 0.25, 0.55), "power", 1.4, 1.0, [1, 4], "2027-04-01", "2027-04-20", "2027-01-20", "2027-06-10", "in_review"],
  ["d27", "metro", "Utility move for the station gate", "rokeya", stretch("rokeya", 0.28, 0.38), "metro", 2.6, 3, [2, 6], "2027-01-28", "2027-03-05", "2027-01-15", "2027-05-31", "in_review"],
  // Approved or being dug
  ["d28", "wasa", "Hydrant line", "zia", stretch("zia", 0.6, 0.85), "water", 1.8, 1.0, [1, 4], "2027-01-14", "2027-01-28", "2027-01-08", "2027-03-05", "approved"],
  ["d29", "dpdc", "Smart meter cabinet cable", "satmasjid", stretch("satmasjid", 0.6, 0.75), "power", 1.0, 0.6, [1, 4], "2027-01-16", "2027-01-25", "2027-01-10", "2027-02-28", "approved"],
  ["d30", "titas", "Gas valve change", "mirpur14", stretch("mirpur14", 0.5, 0.65), "gas", 1.5, 1.2, [1, 4], "2026-12-16", "2027-01-04", "2026-12-14", "2027-01-31", "digging"],
  ["d31", "roads", "Footpath and drain cover repair", "crdatta", stretch("crdatta", 0.75, 0.95), "road_repair", 0.3, 2, [1, 4], "2026-12-18", "2027-01-08", "2026-12-15", "2027-01-31", "digging"],
  ["d32", "btcl", "Junction box replacement", "mirpur", stretch("mirpur", 0.22, 0.25), "internet", 1.1, 1.4, [1, 6], "2026-12-02", "2026-12-22", "2026-12-01", "2027-01-31", "digging"],
  ["d33", "metro", "Drain move at the depot road", "mirpur14", stretch("mirpur14", 0.75, 0.95), "metro", 2.2, 2.4, [2, 4], "2026-12-10", "2027-01-22", "2026-12-05", "2027-02-28", "digging"],
  // Repaired, waiting for somebody to look at the road
  ["d34", "wasa", "Leak repair", "satmasjid", stretch("satmasjid", 0.82, 0.92), "water", 1.7, 1.0, [1, 4], "2026-12-05", "2026-12-19", "2026-12-01", "2026-12-31", "restored"],
  ["d35", "titas", "Service line change", "panthapath", stretch("panthapath", 0.72, 0.9), "gas", 1.4, 0.8, [1, 6], "2026-11-25", "2026-12-14", "2026-11-20", "2026-12-31", "restored"],
  ["d36", "summit", "Duct repair", "pragati", stretch("pragati", 0.1, 0.18), "internet", 0.9, 0.5, [1, 6], "2026-12-08", "2026-12-20", "2026-12-05", "2026-12-31", "restored"],
  // Finished earlier in the year
  ["d37", "wasa", "Trunk main joint", "pragati", stretch("pragati", 0.2, 0.3), "water", 2.6, 1.6, [2, 6], "2026-03-02", "2026-03-24", "2026-03-01", "2026-05-31", "closed"],
  ["d38", "desco", "Cable joint pit", "pragati", stretch("pragati", 0.3, 0.38), "power", 1.6, 1.2, [1, 6], "2026-04-06", "2026-04-20", "2026-04-01", "2026-05-31", "closed"],
  ["d39", "dpdc", "Feeder change", "mirpur", stretch("mirpur", 0.7, 0.76), "power", 1.5, 1.0, [2, 6], "2026-04-12", "2026-05-08", "2026-04-01", "2026-05-31", "closed"],
  ["d40", "titas", "Line pressure upgrade", "rokeya", stretch("rokeya", 0.85, 0.95), "gas", 1.6, 1.0, [1, 6], "2026-05-03", "2026-05-29", "2026-05-01", "2026-06-10", "closed"],
  ["d41", "btcl", "Exchange cable", "panthapath", stretch("panthapath", 0.05, 0.2), "internet", 1.0, 0.6, [1, 6], "2026-10-04", "2026-10-16", "2026-10-01", "2026-11-30", "closed"],
  ["d42", "roads", "Resurfacing", "satmasjid", stretch("satmasjid", 0.05, 0.18), "road_repair", 0.3, 7, [2, 4], "2026-10-10", "2026-10-28", "2026-10-01", "2026-11-30", "closed"],
  ["d43", "wasa", "Storm drain cleaning shaft", "khandakar", stretch("khandakar", 0.8, 0.95), "drainage", 2.4, 1.6, [1, 4], "2026-10-12", "2026-11-02", "2026-10-05", "2026-11-30", "closed"],
  ["d44", "summit", "Ring link", "zia", stretch("zia", 0.4, 0.55), "internet", 0.9, 0.5, [1, 4], "2026-11-02", "2026-11-13", "2026-11-01", "2026-12-15", "closed"],
  ["d45", "titas", "Old line removal", "mirpur", stretch("mirpur", 0.9, 0.96), "gas", 1.5, 1.0, [2, 6], "2026-02-10", "2026-03-04", "2026-02-01", "2026-05-31", "closed"],
  // Not decided or turned down
  ["d46", "titas", "Bazar gas line", "mirpur14", stretch("mirpur14", 0.3, 0.42), "gas", 1.4, 0.9, [1, 4], "2027-06-20", "2027-07-05", "2027-06-01", "2027-07-31", "rejected"],
  ["d47", "desco", "Pole to underground change", "zia", stretch("zia", 0.88, 0.98), "power", 1.2, 0.8, [1, 4], "2027-05-04", "2027-05-22", "2027-05-01", "2027-06-10", "draft"],
];

const PATH: Partial<Record<Status, string[]>> = {
  draft: ["Draft saved"], in_review: ["Draft saved", "Sent for review"], approved: ["Sent for review", "Approved"],
  digging: ["Sent for review", "Approved", "Digging started"], restored: ["Approved", "Digging started", "Road restored"],
  closed: ["Approved", "Digging started", "Road restored", "Closed"],
};

export const DIGS: Dig[] = ROWS.map(([id, org_id, title, road, line, purpose, depth_m, width_m, lanes, start_date, end_date, earliest_start, latest_end, status, merge_id]) => ({
  id, org_id, title, road: ROADS[road], line, purpose, depth_m, width_m, lanes_closed: lanes[0], total_lanes: lanes[1],
  start_date, end_date, earliest_start, latest_end, status, merge_id: merge_id ?? null,
  reason: status === "rejected" ? "The dates fall into the monsoon." : undefined,
  history: (PATH[status] ?? []).map((what, i, all) => ({
    at: ["Digging started"].includes(what) ? start_date : ["Road restored", "Closed"].includes(what) ? end_date : fromDay(Math.min(toDay(start_date) - 14, toDay("2026-12-28")) - (all.length - i)),
    what, by: what === "Approved" || what === "Closed" ? "City officer" : "Agency planner",
  })),
}));

export const NOTES: Note[] = [
  { id: "n1", dig_id: "d1", type: "school", note: "A school gate opens onto this side. Keep a safe path at 8 AM and 2 PM.", avoid_from: "2027-02-14", avoid_to: "2027-02-25" },
  { id: "n2", dig_id: "d16", type: "hospital", note: "Ambulances use this lane. One lane must stay open at all hours." },
  { id: "n3", dig_id: "d10", type: "wheelchair", note: "The footpath ramp is blocked. A flat board over the trench would help." },
  { id: "n4", dig_id: "d6", type: "market", note: "Shopkeepers cannot get deliveries. A gap of 3 m near the kitchen market would help." },
  { id: "n5", dig_id: "d21", type: "hospital", note: "Patients arrive by rickshaw. Please keep the clinic's gate free." },
  { id: "n6", dig_id: "d22", type: "school", note: "Exams run in this week. Work after 3 PM if it is loud.", avoid_from: "2027-04-12", avoid_to: "2027-04-16" },
  { id: "n7", dig_id: "d28", type: "event", note: "A book fair uses this side of the road.", avoid_from: "2027-02-01", avoid_to: "2027-02-07" },
  { id: "n8", dig_id: "d33", type: "wheelchair", note: "The ramp to the bus stop is gone. A temporary ramp is needed." },
  { id: "n9", dig_id: "d11", type: "market", note: "Friday is market day. One side should stay open." },
  { id: "n10", dig_id: "d9", type: "school", note: "This road was closed for five weeks until December. Parents ask for a longer break." },
];

/** What the community has looked at. The key is the dig and the step it was in. */
export const CHECKED: Record<string, "fine" | "problem"> = { "d23:in_review": "fine", "d35:restored": "fine" };

export function planMerge(id: string, digs: Dig[], notes: Note[], rules: Rules): Merge {
  const shared = sharedLengthM(digs[0]!.line, digs[1]!.line, rules.clash_distance_m);
  const avoid = notes.filter((n) => n.avoid_from && n.avoid_to && digs.some((d) => d.id === n.dig_id)).map((n) => ({ from: n.avoid_from!, to: n.avoid_to! }));
  const { options, blocked_by } = mergeOptions(digs, shared, rules, avoid, SAMPLE_TODAY);
  return {
    id, dig_ids: digs.map((d) => d.id), options, blocked_by, chosen: options[0]?.id ?? "", shared_length_m: shared, status: "proposed",
    responses: Object.fromEntries(digs.map((d) => [d.id, "pending" as const])),
  };
}

const pick = (...ids: string[]) => ids.map((id) => DIGS.find((d) => d.id === id)!);
export const MERGES: Merge[] = [
  planMerge("m1", pick("d1", "d2"), NOTES, RULES),
  { ...planMerge("m3", pick("d21", "d22"), NOTES, RULES), status: "accepted", responses: { d21: "accepted", d22: "accepted" } },
];

const event = (n: number, at: string, role: Role, who: string, what: string, dig_id: string, before: string, after: string): Audit =>
  ({ id: `a${n}`, at, role, who, what, dig_id, entity: DIGS.find((d) => d.id === dig_id)?.title ?? dig_id, before, after });
export const AUDIT: Audit[] = [
  event(1, "2026-12-31 10:42", "agency", "Sample DESCO planner", "Said yes to a shared dig", "d21", "Waiting", "Yes"),
  event(2, "2026-12-31 10:15", "ngo", "Sample community member", "Added a note about a school", "d22", "", "Avoid 12 to 16 April"),
  event(3, "2026-12-31 09:30", "agency", "Sample BTCL planner", "Said yes to a shared dig", "d22", "Waiting", "Yes"),
  event(4, "2026-12-30 16:20", "city", "Sample city officer", "Approved the dig", "d7", "In review", "Approved"),
  event(5, "2026-12-30 15:05", "ngo", "Sample community member", "Said the repair is good", "d35", "Road restored", "Checked"),
  event(6, "2026-12-30 13:40", "ngo", "Sample community member", "Added a note about a school", "d1", "", "Avoid 14 to 25 February"),
  event(7, "2026-12-30 11:12", "agency", "Sample Titas planner", "Sent it for review", "d2", "Draft", "In review"),
  event(8, "2026-12-29 17:25", "city", "Sample city officer", "Approved the dig", "d16", "In review", "Approved"),
  event(9, "2026-12-29 14:50", "ngo", "Sample community member", "Added a note about a hospital", "d16", "", "One lane stays open"),
  event(10, "2026-12-29 11:05", "city", "Sample second city officer", "Changed a rule", "Handover days", "3", "2"),
  event(11, "2026-12-28 16:33", "agency", "Sample BTCL planner", "Started digging", "d20", "Approved", "Digging"),
  event(12, "2026-12-28 09:12", "agency", "Sample WASA planner", "Sent it for review", "d1", "Draft", "In review"),
  event(13, "2026-12-27 12:00", "city", "Sample city officer", "Rejected the dig", "d46", "In review", "Rejected"),
  event(14, "2026-12-24 18:10", "ngo", "Sample wheelchair user group lead", "Added a note about wheelchair access", "d10", "", "Board over the trench"),
  event(15, "2026-12-19 17:45", "agency", "Sample WASA site engineer", "Restored the road", "d34", "Digging", "Road restored"),
];
