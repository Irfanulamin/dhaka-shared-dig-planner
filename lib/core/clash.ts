import { daysBetween } from "./dates";
import { lineDistanceM, sharedLengthM } from "./geo";
import type { PlanDig, Rules } from "./types";

export type Clash = {
  /** `repaired_recently`: the road was restored or closed a short while ago, so only one side can still move. */
  kind: "plans" | "repaired_recently";
  shared_length_m: number;
  gap_days: number;
  severity: "high" | "low";
};

const NEVER = new Set(["draft", "rejected", "cancelled"]);
const FINISHED = new Set(["restored", "closed"]);

export function gapDays(a: PlanDig, b: PlanDig): number {
  const [earlier, later] = a.start_date <= b.start_date ? [a, b] : [b, a];
  return Math.max(0, daysBetween(earlier.end_date, later.start_date));
}

/** `draftId` lets a draft be checked before it is sent. */
export function findClash(a: PlanDig, b: PlanDig, rules: Rules, draftId?: string): Clash | null {
  if (a.id === b.id) return null;
  if ([a, b].some((d) => NEVER.has(d.status) && d.id !== draftId)) return null;
  if (FINISHED.has(a.status) && FINISHED.has(b.status)) return null;
  if (a.merge_id && a.merge_id === b.merge_id) return null;

  const gap = gapDays(a, b);
  if (gap >= rules.min_gap_days) return null;
  if (lineDistanceM(a.line, b.line) > rules.clash_distance_m) return null;

  const shared = sharedLengthM(a.line, b.line, rules.clash_distance_m);
  return {
    kind: FINISHED.has(a.status) || FINISHED.has(b.status) ? "repaired_recently" : "plans",
    shared_length_m: shared,
    gap_days: gap,
    severity: shared >= rules.min_shared_length_m ? "high" : "low",
  };
}
