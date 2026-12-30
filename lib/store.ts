"use client";
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { findClash, type Clash } from "@/lib/core/clash";
import { delayRipple, type Move } from "@/lib/core/delay";
import { canMove, isLate } from "@/lib/core/lifecycle";
import { noDigHit } from "@/lib/core/merge";
import { PUBLIC_STATUSES, type Rules, type Status } from "@/lib/core/types";
import type { Place } from "@/lib/places";
import { AUDIT, CHECKED, DIGS, MERGES, NOTES, ORGS, PEOPLE, planMerge, RULES, SAMPLE_TODAY, type Audit, type Dig, type Merge, type Note, type Org, type Person, type Role } from "@/lib/sample/data";

/** UI PREVIEW: everything lives on this device. There is no server yet. */
type State = {
  digs: Dig[]; notes: Note[]; merges: Merge[]; orgs: Org[]; people: Person[]; rules: Rules; audit: Audit[];
  checked: Record<string, "fine" | "problem">; aiOn: boolean; agency: string;
  /** The city that the panels show, or the whole country. */
  place: Place;
  setPlace: (place: Place) => void;
  check: (id: string, answer: "fine" | "problem") => void;
  reset: () => void;
  setAgency: (id: string) => void;
  addDig: (dig: Omit<Dig, "id" | "history" | "status">, status: "draft" | "in_review") => string;
  move: (id: string, to: Status, by: string, reason?: string) => void;
  delay: (id: string, newEnd: string, reason: string) => Move[];
  addNote: (note: Omit<Note, "id">) => void;
  suggestMerge: (a: string, b: string) => string;
  choose: (merge: string, option: string) => void;
  respond: (merge: string, dig: string, answer: "accepted" | "declined") => void;
  approveMerge: (merge: string) => void;
  setRules: (rules: Rules) => void;
  setPerson: (id: string, change: Partial<Person>) => void;
  addPerson: (person: Omit<Person, "id" | "active">) => void;
  setOrg: (id: string, change: Partial<Org>) => void;
  setAi: (on: boolean) => void;
};

export const worksIn = (orgs: Org[], id: string, place: Place) => place === "all" || Boolean(orgs.find((o) => o.id === id)?.cities.includes(place));
const newId = (letter: string) => `${letter}-${crypto.randomUUID().slice(0, 8)}`;
const NAMES: Partial<Record<Status, string>> = {
  in_review: "Sent for review", approved: "Approved", digging: "Digging started", restored: "Road restored", closed: "Closed", rejected: "Rejected", cancelled: "Cancelled",
};
const WHO: Record<Role, string> = { agency: "Agency planner", ngo: "Community member", city: "City officer" };
const now = () => `${SAMPLE_TODAY} ${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date())}`;
const log = (s: State, role: Role, what: string, entity: string, before: string, after: string, dig_id?: string): Audit[] =>
  [{ id: newId("a"), at: now(), role, who: WHO[role], what, entity, before, after, dig_id }, ...s.audit];
const START = { digs: DIGS, notes: NOTES, merges: MERGES, orgs: ORGS, people: PEOPLE, rules: RULES, audit: AUDIT, checked: CHECKED, aiOn: false };

export const useStore = create<State>()(persist((set, get) => ({
  ...START, agency: "wasa", place: "all",
  reset: () => set(START),
  check: (id, answer) => set((s) => {
    const dig = s.digs.find((d) => d.id === id);
    if (!dig) return s;
    const what = dig.status === "restored" ? (answer === "fine" ? "Said the repair is good" : "Said the repair is bad") : "Had no concerns";
    return {
      checked: { ...s.checked, [`${id}:${dig.status}`]: answer },
      digs: s.digs.map((d) => (d === dig ? { ...d, history: [...d.history, { at: SAMPLE_TODAY, what, by: WHO.ngo }] } : d)),
      audit: log(s, "ngo", what, dig.title, "", "Checked", id),
    };
  }),
  setPlace: (place) => set((s) => ({
    place,
    agency: worksIn(s.orgs, s.agency, place) ? s.agency : s.orgs.find((o) => o.type === "agency" && worksIn(s.orgs, o.id, place))?.id ?? s.agency,
  })),
  setAgency: (agency) => set((s) => ({ agency, place: worksIn(s.orgs, agency, s.place) ? s.place : "all" })),
  addDig: (dig, status) => {
    const id = newId("d");
    set((s) => ({
      digs: [{ ...dig, id, status, history: [{ at: SAMPLE_TODAY, what: status === "draft" ? "Draft saved" : "Sent for review", by: "Agency planner" }] }, ...s.digs],
      audit: log(s, "agency", status === "draft" ? "Saved a draft" : "Sent it for review", dig.title, "", status, id),
    }));
    return id;
  },
  move: (id, to, by, reason) => set((s) => {
    const dig = s.digs.find((d) => d.id === id);
    if (!dig || !canMove(dig.status, to)) return s;
    const step = { at: SAMPLE_TODAY, what: NAMES[to] ?? to, by };
    return {
      digs: s.digs.map((d) => (d === dig ? { ...d, status: to, reason, history: [...d.history, step] } : d)),
      audit: log(s, by === WHO.city ? "city" : "agency", step.what, dig.title, dig.status, to, id),
    };
  }),
  delay: (id, newEnd, reason) => {
    const s = get();
    const late = s.digs.find((d) => d.id === id)!;
    const chain = s.digs.filter((d) => d.id !== id && ((late.merge_id && d.merge_id === late.merge_id) || findClash(late, d, s.rules)));
    const moves = delayRipple(late, newEnd, chain, s.rules);
    set({
      digs: s.digs.map((d) => {
        const m = moves.find((x) => x.dig_id === d.id);
        return m ? { ...d, start_date: m.new_start, end_date: m.new_end, status: m.back_to_review ? "in_review" : d.status,
          history: [...d.history, { at: SAMPLE_TODAY, what: d.id === id ? `Delayed: ${reason}` : "Moved because an earlier dig is late", by: "Agency planner" }] } : d;
      }),
      audit: log(s, "agency", "Reported a delay", late.title, late.end_date, newEnd, id),
    });
    return moves;
  },
  addNote: (note) => set((s) => ({ notes: [...s.notes, { ...note, id: newId("n") }], audit: log(s, "ngo", "Added a note", s.digs.find((d) => d.id === note.dig_id)?.title ?? "", "", note.note, note.dig_id) })),
  suggestMerge: (a, b) => {
    const s = get();
    const old = s.merges.find((m) => m.dig_ids.includes(a) && m.dig_ids.includes(b) && m.status !== "declined");
    if (old) return old.id;
    const id = newId("m");
    set({ merges: [...s.merges, planMerge(id, s.digs.filter((d) => d.id === a || d.id === b), s.notes, s.rules)] });
    return id;
  },
  // Another plan needs a new yes from everybody.
  choose: (id, option) => set((s) => ({ merges: s.merges.map((m) => (m.id === id && m.status === "proposed" && m.chosen !== option
    ? { ...m, chosen: option, responses: Object.fromEntries(m.dig_ids.map((d) => [d, "pending" as const])) } : m)) })),
  respond: (id, digId, answer) => set((s) => {
    const merge = s.merges.find((m) => m.id === id);
    if (!merge || merge.status !== "proposed") return s;
    const responses = { ...merge.responses, [digId]: answer };
    const answers = Object.values(responses);
    const status = answers.includes("declined") ? "declined" as const : answers.every((a) => a === "accepted") ? "accepted" as const : merge.status;
    return {
      merges: s.merges.map((m) => (m === merge ? { ...m, responses, status } : m)),
      digs: status === "accepted" ? s.digs.map((d) => (merge.dig_ids.includes(d.id) ? { ...d, merge_id: id } : d)) : s.digs,
      audit: log(s, "agency", answer === "accepted" ? "Said yes to a shared dig" : "Said no to a shared dig", s.digs.find((d) => d.id === digId)?.title ?? "", "Waiting", answer === "accepted" ? "Yes" : "No", digId),
    };
  }),
  approveMerge: (id) => set((s) => {
    const merge = s.merges.find((m) => m.id === id);
    const option = merge?.options.find((o) => o.id === merge.chosen);
    if (!merge || !option || merge.status !== "accepted") return s;
    return {
      merges: s.merges.map((m) => (m === merge ? { ...m, status: "approved" as const } : m)),
      digs: s.digs.map((d) => {
        const slot = option.slots.find((x) => x.dig_id === d.id);
        return slot ? { ...d, status: "approved" as const, start_date: slot.new_start, end_date: slot.new_end, history: [...d.history, { at: SAMPLE_TODAY, what: "Approved as a shared dig", by: "City officer" }] } : d;
      }),
      audit: merge.dig_ids.reduce((audit, digId) => log({ ...s, audit }, "city", "Approved the shared dig", s.digs.find((d) => d.id === digId)?.title ?? "", "In review", "Approved", digId), s.audit),
    };
  }),
  setRules: (rules) => set((s) => ({ rules, audit: log(s, "city", "Rules changed", "Planning rules", "", "") })),
  setPerson: (id, change) => set((s) => ({ people: s.people.map((p) => (p.id === id ? { ...p, ...change } : p)), audit: log(s, "city", "User changed", s.people.find((p) => p.id === id)?.name ?? "", "", Object.entries(change).join(" ")) })),
  addPerson: (person) => set((s) => ({ people: [{ ...person, id: newId("p"), active: true }, ...s.people], audit: log(s, "city", "User added", person.name, "", person.role) })),
  setOrg: (id, change) => set((s) => ({ orgs: s.orgs.map((o) => (o.id === id ? { ...o, ...change } : o)), audit: log(s, "city", "Organisation changed", s.orgs.find((o) => o.id === id)?.name ?? "", "", Object.entries(change).join(" ")) })),
  setAi: (aiOn) => set((s) => ({ aiOn, audit: log(s, "city", "AI switched", "AI suggestions", String(!aiOn), String(aiOn)) })),
}), {
  name: "dig-planner", version: 2, skipHydration: true,
  // Version 1 knew only Dhaka, so its saved sample cannot be used any more.
  migrate: () => ({}) as State,
}));

export type Tone = "digging" | "planned" | "late" | "finished" | "waiting";
export const toneOf = (d: Dig): Tone =>
  isLate(d, SAMPLE_TODAY) ? "late" : d.status === "digging" ? "digging" : d.status === "approved" ? "planned" : d.status === "restored" || d.status === "closed" ? "finished" : "waiting";
export const isPublic = (d: Dig) => PUBLIC_STATUSES.includes(d.status);
export const orgName = (orgs: Org[], id: string) => orgs.find((o) => o.id === id)?.name ?? id;

export type Pair = Clash & { key: string; a: Dig; b: Dig };
export function clashesOf(digs: Dig[], rules: Rules): Pair[] {
  const pairs: Pair[] = [];
  digs.forEach((a, i) => digs.slice(i + 1).forEach((b) => {
    if (a.road !== b.road) return;
    const clash = findClash(a, b, rules);
    if (clash) pairs.push({ ...clash, key: `${a.id}-${b.id}`, a, b });
  }));
  return pairs;
}

/** The digs of the place that the menu shows. */
export function usePlaceDigs() {
  const digs = useStore((s) => s.digs);
  const place = useStore((s) => s.place);
  return useMemo(() => (place === "all" ? digs : digs.filter((d) => d.city === place)), [digs, place]);
}

/** Everything the shared base needs, read in one place. */
export function useBase() {
  const digs = useStore((s) => s.digs);
  const rules = useStore((s) => s.rules);
  const merges = useStore((s) => s.merges);
  const notes = useStore((s) => s.notes);
  const checked = useStore((s) => s.checked);
  return useMemo(() => ({ pairs: clashesOf(digs, rules), merges, notes, checked }), [digs, rules, merges, notes, checked]);
}

export type Label = "ready" | "merge" | "fix";
/** The rule-based label. The AI may later add a reason to it. */
export function labelOf(dig: Dig, pairs: Pair[], rules: Rules): { label: Label; why: string } {
  const mine = pairs.filter((p) => p.a.id === dig.id || p.b.id === dig.id);
  if (mine.some((p) => p.kind === "repaired_recently")) return { label: "fix", why: "repaired" };
  if (dig.end_date > dig.latest_end) return { label: "fix", why: "latest" };
  if (noDigHit(dig.start_date, dig.end_date, rules.no_dig_periods)) return { label: "fix", why: "no_dig" };
  if (mine.some((p) => p.severity === "high")) return { label: "merge", why: "high" };
  return { label: "ready", why: mine.length ? "low" : "clear" };
}
