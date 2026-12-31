import type { MergeOption } from "@/lib/core/merge";
import type { PlanRoadwork } from "@/lib/core/types";
import type { City } from "@/lib/places";

/** The sample stands still on this day, on the server too. */
export const SAMPLE_TODAY = "2026-12-31";

export type Org = { id: string; name: string; type: Role; is_private: boolean; active: boolean; /** Where it works. */ cities: readonly City[]; /** The official logo, a file of this website. */ logo?: string | null };
export type Role = "agency" | "city" | "admin";
export type Person = { id: string; name: string; email: string; org_id: string; role: Role; active: boolean; picture?: string | null; last_sign_in?: string | null };
/** An organisation that asked to join. */
export type JoinRequest = { id: string; org_name: string; type: "agency" | "city"; is_private: boolean; cities: City[]; person: string; email: string; why: string; status: "waiting" | "approved" | "rejected"; answer: string; at: string };
export type Me = { id: string; name: string; email: string; role: Role; org_id: string; org: string; cities: City[]; picture?: string | null; logo?: string | null };
export const NOTE_TYPES = ["school", "hospital", "market", "wheelchair", "event"] as const;
export type NoteType = (typeof NOTE_TYPES)[number];
export type Note = { id: string; roadwork_id: string; type: NoteType; note: string; avoid_from?: string; avoid_to?: string };
export type Step = { at: string; what: string; by: string };
export type Roadwork = PlanRoadwork & { org_id: string; city: City; title: string; road: string; lanes_closed: number; total_lanes: number; reason?: string | null; history: Step[] };
/** A side of a clash. The server sends no name, purpose or exact date of a hidden one. */
export type Side = Pick<Roadwork, "id" | "org_id" | "city" | "road" | "title" | "status" | "line" | "start_date" | "end_date"> & { hidden?: boolean };
export type Merge = {
  id: string; roadwork_ids: string[]; options: MergeOption[]; blocked_by: string[]; chosen: string; shared_length_m: number;
  status: "proposed" | "accepted" | "declined" | "approved"; responses: Record<string, "pending" | "accepted" | "declined">;
};
export type Photo = { id: string; roadwork_id: string; stage: "before" | "after"; url: string };
export type Audit = { id: string; at: string; role: Role; roadwork_id?: string | null; who: string; what: string; entity: string; before: string; after: string };
