import { addDays, daysBetween, durationDays, overlaps } from "./dates";
import type { NoDigPeriod, PlanDig, Rules } from "./types";

export type Slot = { dig_id: string; work_order: number; new_start: string; new_end: string; days_moved: number };
export type MergeOption = {
  id: string;
  start_date: string;
  end_date: string;
  slots: Slot[];
  days_saved: number;
  money_saved: number;
  days_moved: number;
  note_conflicts: number;
  score: number;
};
export type AvoidPeriod = { from: string; to: string };
export type MergeResult = { options: MergeOption[]; blocked_by: string[] };

export function savings(digs: PlanDig[], sharedLengthM: number, rules: Rules) {
  const durations = digs.map((d) => durationDays(d.start_date, d.end_date));
  const separate = durations.reduce((a, b) => a + b, 0);
  const shared = Math.max(...durations) + rules.handover_days * (digs.length - 1);
  const width = Math.min(...digs.map((d) => d.width_m));
  return {
    separate_days: separate,
    shared_days: shared,
    days_saved: Math.max(0, separate - shared),
    money_saved: Math.max(0, Math.round(sharedLengthM * width * (digs.length - 1) * rules.repair_rate_bdt_per_m2)),
  };
}

/** Deepest line first, the road surface always last. */
export const workOrder = (digs: PlanDig[]) =>
  [...digs].sort((a, b) =>
    Number(a.purpose === "road_repair") - Number(b.purpose === "road_repair") || b.depth_m - a.depth_m);

export const noDigHit = (start: string, end: string, periods: NoDigPeriod[]) =>
  periods.find((p) => overlaps(start, end, p.from, p.to));

/**
 * Tries every start week. The crews overlap: each one starts `handover_days` after the one before it,
 * and nobody finishes before the crew that has to leave the trench first.
 */
export function mergeOptions(digs: PlanDig[], sharedLengthM: number, rules: Rules, avoid: AvoidPeriod[], notBefore: string): MergeResult {
  const ordered = workOrder(digs);
  const saved = savings(digs, sharedLengthM, rules);
  const blocked = new Set<string>();
  const found: Omit<MergeOption, "id">[] = [];

  const earliest = digs.map((d) => d.earliest_start).sort()[0]!;
  const first = earliest < notBefore ? notBefore : earliest;
  const last = digs.map((d) => d.latest_end).sort().at(-1)!;

  for (let start = first; start <= last; start = addDays(start, 7)) {
    const slots: Slot[] = [];
    let previousEnd = "";
    ordered.forEach((dig, i) => {
      const from = addDays(start, i * rules.handover_days);
      const own = addDays(from, durationDays(dig.start_date, dig.end_date) - 1);
      const after = previousEnd ? addDays(previousEnd, rules.handover_days) : own;
      const to = i > 0 && own < after ? after : own;
      previousEnd = to;
      slots.push({
        dig_id: dig.id, work_order: i + 1, new_start: from, new_end: to,
        days_moved: Math.abs(daysBetween(dig.start_date, from)),
      });
    });

    const end = slots.map((s) => s.new_end).sort().at(-1)!;
    const early = ordered.find((d, i) => slots[i]!.new_start < d.earliest_start);
    const late = ordered.find((d, i) => slots[i]!.new_end > d.latest_end);
    const closed = noDigHit(start, end, rules.no_dig_periods);
    if (early) blocked.add(`earliest_start:${early.earliest_start}`);
    if (late) blocked.add(`latest_end:${late.latest_end}`);
    if (closed) blocked.add(`no_dig:${closed.name}`);
    if (early || late || closed) continue;

    const daysMoved = slots.reduce((sum, s) => sum + s.days_moved, 0);
    const conflicts = avoid.filter((a) => overlaps(start, end, a.from, a.to)).length;
    // The real length of the plan, because a short crew may have to wait for the one before it.
    const daysSaved = Math.max(0, saved.separate_days - durationDays(start, end));
    found.push({
      start_date: start, end_date: end, slots, days_saved: daysSaved, money_saved: saved.money_saved,
      days_moved: daysMoved, note_conflicts: conflicts,
      score: daysSaved * 2 + saved.money_saved / 100_000 - daysMoved * 0.5 - conflicts * 20,
    });
  }

  const options = found
    .sort((a, b) => b.score - a.score || a.start_date.localeCompare(b.start_date))
    .slice(0, 3)
    .map((o, i) => ({ id: "ABC"[i]!, ...o }));
  return { options, blocked_by: options.length ? [] : [...blocked] };
}
