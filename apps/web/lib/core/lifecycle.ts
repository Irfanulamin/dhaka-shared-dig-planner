import type { Status } from "./types";

const STEPS: Record<Status, readonly Status[]> = {
  draft: ["in_review", "cancelled"],
  in_review: ["approved", "rejected", "cancelled"],
  approved: ["working", "in_review", "cancelled"],
  working: ["restored"],
  restored: ["closed", "working"],
  closed: [],
  rejected: [],
  cancelled: [],
};

export const canMove = (from: Status, to: Status) => STEPS[from].includes(to);

/** Late is worked out, never saved. */
export const isLate = (roadwork: { status: Status; end_date: string }, today: string) =>
  roadwork.end_date < today && (roadwork.status === "approved" || roadwork.status === "working");
