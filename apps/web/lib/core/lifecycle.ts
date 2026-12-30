import type { Status } from "./types";

const STEPS: Record<Status, readonly Status[]> = {
  draft: ["in_review", "cancelled"],
  in_review: ["approved", "rejected", "cancelled"],
  approved: ["digging", "in_review", "cancelled"],
  digging: ["restored"],
  restored: ["closed", "digging"],
  closed: [],
  rejected: [],
  cancelled: [],
};

export const canMove = (from: Status, to: Status) => STEPS[from].includes(to);

/** Late is worked out, never saved. */
export const isLate = (dig: { status: Status; end_date: string }, today: string) =>
  dig.end_date < today && (dig.status === "approved" || dig.status === "digging");
