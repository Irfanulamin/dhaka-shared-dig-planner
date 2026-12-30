import type { Purpose, Status } from "./core/types";
import type { Level } from "./core/slowdown";
import type { NoteType, Role } from "./sample/data";
import type { Tone } from "./store";

export const TONE_LABEL: Record<Tone, string> = { digging: "Digging now", planned: "Planned", late: "Late", finished: "Finished", waiting: "Not approved" };
export const STATUS_LABEL: Record<Status, string> = {
  draft: "Draft", in_review: "In review", approved: "Approved", digging: "Digging", restored: "Road restored", closed: "Closed", rejected: "Rejected", cancelled: "Cancelled",
};
export const PURPOSE_LABEL: Record<Purpose, string> = {
  water: "Water", sewer: "Sewer", drainage: "Drainage", gas: "Gas", power: "Power", internet: "Internet", metro: "Metro", road_repair: "Road repair", road_safety: "Road safety",
};
export const LEVEL_LABEL: Record<Level, string> = { low: "Low", medium: "Medium", high: "High" };
export const NOTE_LABEL: Record<NoteType, string> = { school: "School", hospital: "Hospital", market: "Market", wheelchair: "Wheelchair access", event: "Event" };
export const ROLE_LABEL: Record<Role, string> = { agency: "Agency planner", ngo: "Community group", city: "City officer", admin: "Super admin" };

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
