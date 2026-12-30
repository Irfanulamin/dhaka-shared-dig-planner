import { addDays, durationDays } from "./dates";
import { noDigHit } from "./merge";
import type { PlanDig, Rules } from "./types";

export type Move = {
  dig_id: string;
  old_start: string; old_end: string;
  new_start: string; new_end: string;
  back_to_review: boolean;
  why: "latest_end" | "no_dig" | null;
};

/** `chain` holds the later digs on the same stretch or in the same merge. */
export function delayRipple(late: PlanDig, newEnd: string, chain: PlanDig[], rules: Rules): Move[] {
  const judge = (dig: PlanDig, start: string, end: string): Move => {
    const why = end > dig.latest_end ? "latest_end" : noDigHit(start, end, rules.no_dig_periods) ? "no_dig" : null;
    return {
      dig_id: dig.id, old_start: dig.start_date, old_end: dig.end_date,
      new_start: start, new_end: end, why,
      // Work that has already begun cannot go back to being a plan.
      back_to_review: why !== null && dig.status === "approved",
    };
  };

  const moves = [judge(late, late.start_date, newEnd)];
  let previousEnd = newEnd;
  const later = chain
    .filter((d) => d.id !== late.id && d.start_date >= late.start_date && (d.status === "approved" || d.status === "in_review"))
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id.localeCompare(b.id));

  for (const dig of later) {
    if (dig.start_date > previousEnd) {
      previousEnd = dig.end_date;
      continue;
    }
    const start = addDays(previousEnd, 1);
    const end = addDays(start, durationDays(dig.start_date, dig.end_date) - 1);
    moves.push(judge(dig, start, end));
    previousEnd = end;
  }
  return moves;
}
