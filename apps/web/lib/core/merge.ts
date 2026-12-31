import { overlaps } from "./dates";
import type { NoWorkPeriod } from "./types";

/** The server works these out. */
export type Slot = { roadwork_id: string; work_order: number; new_start: string; new_end: string; days_moved: number };
export type MergeOption = {
  id: string; start_date: string; end_date: string; slots: Slot[];
  days_saved: number; money_saved: number; days_moved: number; note_conflicts: number; score: number;
};

export const noWorkHit = (start: string, end: string, periods: NoWorkPeriod[]) =>
  periods.find((p) => overlaps(start, end, p.from, p.to));
