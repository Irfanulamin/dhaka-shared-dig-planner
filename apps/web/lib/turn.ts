import type { Audit, Roadwork, Me, Merge, Role } from "./sample/data";
import type { Place } from "./places";
import type { Pair } from "./store";

/** The shared base: every roadwork has one side that acts next, and every desk reads it from here. */
export type Turn = { who: Role; org?: string; text: string; button: string; merge?: string } | null;
export type Base = { pairs: Pair[]; merges: Merge[] };

export function turnOf(roadwork: Roadwork, { pairs, merges }: Base): Turn {
  const agency = (text: string, button: string, merge?: string): Turn => ({ who: "agency", org: roadwork.org_id, text, button, merge });
  switch (roadwork.status) {
    case "draft": return agency("Finish the draft and send it", "Open the draft");
    case "in_review": {
      const merge = merges.find((m) => m.roadwork_ids.includes(roadwork.id) && m.status !== "declined" && m.status !== "approved");
      if (merge?.status === "accepted") return { who: "city", text: "Both agencies said yes to one shared roadwork", button: "Decide" };
      if (merge) {
        if (merge.responses[roadwork.id] === "pending") return agency("Answer the shared roadwork", "See the weeks", merge.id);
        const other = merge.roadwork_ids.find((id) => merge.responses[id] === "pending");
        return { who: "agency", org: `not:${other ?? roadwork.id}`, text: "Waiting for the other agency's answer", button: "See the weeks", merge: merge.id };
      }
      const declined = merges.some((m) => m.status === "declined" && m.roadwork_ids.includes(roadwork.id));
      if (!declined && pairs.some((p) => p.kind === "plans" && p.severity === "high" && (p.a.id === roadwork.id || p.b.id === roadwork.id))) return agency("Another agency plans the same stretch", "See the clash");
      return { who: "city", text: "Decide about this roadwork", button: "Decide" };
    }
    case "approved": return agency("Say when the work starts", "Open the roadwork");
    case "working": return agency("Say when the road is restored", "Open the roadwork");
    case "restored": return { who: "city", text: "Check if the road is good again", button: "Check it" };
    default: return null;
  }
}

/** Approved work that has not begun is normal waiting, so it only counts from its first day on. */
export const isTask = (roadwork: Roadwork, turn: Turn, me: Me | null, today: string) =>
  Boolean(me && turn && turn.who === me.role && (me.role === "agency" ? turn.org === me.org_id : me.cities.includes(roadwork.city))
    && !(roadwork.status === "approved" && roadwork.start_date > today) && !(roadwork.status === "working" && roadwork.end_date > today));

export const eventsFor = (audit: Audit[], roadworks: Roadwork[], role: Role, org: string, place: Place) =>
  audit.filter((a) => {
    const roadwork = roadworks.find((d) => d.id === a.roadwork_id);
    if (place !== "all" && !roadwork) return false;
    return role !== "agency" || roadwork?.org_id === org;
  });
