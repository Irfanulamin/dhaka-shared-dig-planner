import type { Purpose } from "@/lib/core/types";

/** An example with invented roadworks. The months run from January to June, 181 days. */
export const SPAN = 181;
export const CREWS: { purpose: Purpose; name: string; start: number; days: number }[] = [
  { purpose: "water", name: "Water", start: 12, days: 28 }, { purpose: "gas", name: "Gas", start: 74, days: 24 }, { purpose: "internet", name: "Internet", start: 138, days: 14 },
];
export const HANDOVER = 2;
export const FROM = 74;
export const MONTHS = [{ name: "Jan", from: 0 }, { name: "Feb", from: 31 }, { name: "Mar", from: 59 }, { name: "Apr", from: 90 }, { name: "May", from: 120 }, { name: "Jun", from: 151 }];
export const APART = CREWS.reduce((n, c) => n + c.days, 0);
export const TOGETHER = Math.max(...CREWS.map((c) => c.days)) + HANDOVER * (CREWS.length - 1);
