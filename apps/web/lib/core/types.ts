export type Point = [lng: number, lat: number];
export type Line = Point[];

export const PURPOSES = [
  "water", "sewer", "drainage", "gas", "power", "internet", "metro", "road_repair", "road_safety",
] as const;
export type Purpose = (typeof PURPOSES)[number];

export const STATUSES = [
  "draft", "in_review", "approved", "working", "restored", "closed", "rejected", "cancelled",
] as const;
export type Status = (typeof STATUSES)[number];

export const PUBLIC_STATUSES: readonly Status[] = ["approved", "working", "restored", "closed"];

export type NoWorkPeriod = { name: string; from: string; to: string };

export type Rules = {
  /** The longest line that an agency may draw for one roadwork. */
  max_length_m: number;
  clash_distance_m: number;
  min_gap_days: number;
  min_shared_length_m: number;
  handover_days: number;
  repair_rate_bdt_per_m2: number;
  no_work_periods: NoWorkPeriod[];
};

/** The part of a roadwork that the planning logic needs. Dates are YYYY-MM-DD, and both ends count. */
export type PlanRoadwork = {
  id: string;
  line: Line;
  purpose: Purpose;
  depth_m: number;
  width_m: number;
  start_date: string;
  end_date: string;
  earliest_start: string;
  latest_end: string;
  status: Status;
  merge_id?: string | null;
};
