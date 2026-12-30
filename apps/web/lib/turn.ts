import type { Audit, Dig, Me, Merge, Note, Role } from "./sample/data";
import type { Place } from "./places";
import type { Pair } from "./store";

/** The shared base: every dig has one side that acts next, and all three roles read it from here. */
export type Turn = { who: Role; org?: string; text: string; button: string; merge?: string } | null;
export type Base = { pairs: Pair[]; merges: Merge[]; notes: Note[]; checked: Record<string, "fine" | "problem"> };

export function turnOf(dig: Dig, { pairs, merges, notes, checked }: Base): Turn {
  const agency = (text: string, button: string, merge?: string): Turn => ({ who: "agency", org: dig.org_id, text, button, merge });
  const looked = checked[`${dig.id}:${dig.status}`];
  switch (dig.status) {
    case "draft": return agency("Finish the draft and send it", "Open the draft");
    case "in_review": {
      const merge = merges.find((m) => m.dig_ids.includes(dig.id) && m.status !== "declined" && m.status !== "approved");
      if (merge?.status === "accepted") return { who: "city", text: "Both agencies said yes to one shared dig", button: "Decide" };
      if (merge) {
        if (merge.responses[dig.id] === "pending") return agency("Answer the shared dig", "See the weeks", merge.id);
        const other = merge.dig_ids.find((id) => merge.responses[id] === "pending");
        return { who: "agency", org: `not:${other ?? dig.id}`, text: "Waiting for the other agency's answer", button: "See the weeks", merge: merge.id };
      }
      const declined = merges.some((m) => m.status === "declined" && m.dig_ids.includes(dig.id));
      if (!declined && pairs.some((p) => p.kind === "plans" && p.severity === "high" && (p.a.id === dig.id || p.b.id === dig.id))) return agency("Another agency plans the same stretch", "See the clash");
      if (!looked && !notes.some((n) => n.dig_id === dig.id)) return { who: "ngo", text: "Say what people near the road need", button: "Look at it" };
      return { who: "city", text: "Decide about this dig", button: "Decide" };
    }
    case "approved": return agency("Say when the digging starts", "Open the dig");
    case "digging": return agency("Say when the road is restored", "Open the dig");
    case "restored": return looked
      ? { who: "city", text: looked === "fine" ? "The community says the repair is good" : "The community says the repair is bad", button: "Close it" }
      : { who: "ngo", text: "Check if the road is good again", button: "Look at it" };
    default: return null;
  }
}

/** Approved work that has not begun is normal waiting, so it only counts from its first day on. */
export const isTask = (dig: Dig, turn: Turn, me: Me | null, today: string) =>
  Boolean(me && turn && turn.who === me.role && (me.role === "agency" ? turn.org === me.org_id : me.cities.includes(dig.city))
    && !(dig.status === "approved" && dig.start_date > today) && !(dig.status === "digging" && dig.end_date > today));

export const eventsFor = (audit: Audit[], digs: Dig[], role: Role, org: string, place: Place) =>
  audit.filter((a) => {
    const dig = digs.find((d) => d.id === a.dig_id);
    if (place !== "all" && !dig) return false;
    return role === "city" ? true : role === "agency" ? dig?.org_id === org : Boolean(dig && dig.status !== "draft");
  });
