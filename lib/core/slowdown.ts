export type Level = "low" | "medium" | "high";

/** An estimate from closed lanes. There is no live traffic behind it. */
export function slowdown(lanesClosed: number, totalLanes: number, peak: boolean) {
  const score = (lanesClosed / Math.max(1, totalLanes)) * (peak ? 1.5 : 1);
  const level: Level = score < 0.25 ? "low" : score <= 0.5 ? "medium" : "high";
  return { score, level };
}
