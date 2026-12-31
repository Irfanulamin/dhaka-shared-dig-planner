"use client";
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isLate } from "@/lib/core/lifecycle";
import { noWorkHit } from "@/lib/core/merge";
import { PUBLIC_STATUSES, type Rules, type Status } from "@/lib/core/types";
import { DEMO_PASSWORD } from "@/lib/demo";
import { covers, type Place } from "@/lib/places";
import { SAMPLE_TODAY, type Audit, type Roadwork, type JoinRequest, type Me, type Merge, type Note, type Org, type Person, type Photo, type Role, type Side } from "@/lib/sample/data";
import type { Arrived } from "./picture";
import start from "./sample/public.json";
import { toast } from "./toast";

export type Pair = { key: string; kind: "plans" | "repaired_recently"; severity: "high" | "low"; shared_length_m: number; gap_days?: number; a: Side; b: Side };
/** What the server lets this person see. The browser never gets more than that. */
type Data = {
  me: Me | null; roadworks: Roadwork[]; pairs: Pair[]; photos: Photo[]; notes: Note[]; merges: Merge[]; orgs: Org[]; people: Person[]; rules: Rules; audit: Audit[];
  requests: JoinRequest[]; aiOn: boolean; features: { ai: boolean; places: boolean; photos: boolean };
};
type State = Data & {
  /** `saved` is the copy on this device, `live` came from the server. */
  source: "saved" | "live" | "failed";
  agency: string;
  /** The city that the panels show, or the whole country. */
  place: Place;
  setPlace: (place: Place) => void;
  /** The super admin looks at the planner as this person. Nothing can be changed meanwhile. */
  viewing: { id: string; name: string } | null;
};

/** Public roadworks only, so the first screen is full before the server has answered. */
const START = { ...start, me: null, pairs: [], photos: [], merges: [], people: [], requests: [], audit: [], aiOn: false, features: { ai: false, places: false, photos: false } } as unknown as Data;

export const useStore = create<State>()(persist((set) => ({
  ...START, source: "saved", agency: "", place: "all", viewing: null,
  setPlace: (place) => set({ place }),
}), {
  name: "oligoli", version: 5, skipHydration: true,
  partialize: ({ source: _s, people: _p, requests: _r, viewing: _v, setPlace: _f, ...rest }) => rest as State,
  // Older versions kept their own changes on the device. Now the server has them.
  migrate: () => ({}) as State,
}));

// ---- talking to the server
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public field?: string) { super(message); }
}

export async function api<T>(path: string, method: "GET" | "POST" | "PUT" = "GET", body?: unknown): Promise<T> {
  // The server would refuse it too, because it still knows who is signed in.
  if (method !== "GET" && useStore.getState().viewing && !/\/look|^\/log/.test(path)) throw new ApiError(0, "looking", "You are only looking as somebody else. Stop looking first.");
  let answer: Response;
  try {
    answer = await fetch(`/api/v1${path}`, { method, credentials: "same-origin", headers: { "x-oligoli": "1", ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, "offline", navigator.onLine ? "The server does not answer. Try again in a moment." : "You have no internet. Try again when you are back online.");
  }
  const data = await answer.json().catch(() => null);
  if (!answer.ok || !data) throw new ApiError(answer.status, data?.error?.code ?? "server", data?.error?.message ?? "The server could not do this. Try again in a moment.", data?.error?.field ?? undefined);
  return data as T;
}

/** The chat. The server sends each step the moment it is done, then the checked answer. */
export async function askChat<T>(question: string, before: string[], again: number, onStep: (step: string) => void, signal: AbortSignal): Promise<T> {
  const offline = () => new ApiError(0, "offline", navigator.onLine ? "The server does not answer. Try again in a moment." : "You have no internet. Try again when you are back online.");
  let reader: ReadableStreamDefaultReader<string>;
  try {
    const answer = await fetch("/api/v1/ask", { method: "POST", credentials: "same-origin", signal, headers: { "x-oligoli": "1", "content-type": "application/json" }, body: JSON.stringify({ question, before, again }) });
    if (!answer.ok || !answer.body) {
      const data = await answer.json().catch(() => null);
      throw new ApiError(answer.status, data?.error?.code ?? "server", data?.error?.message ?? "The server could not do this. Try again in a moment.");
    }
    reader = answer.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      const lines = (rest + (value ?? "")).split("\n");
      rest = done ? "" : lines.pop()!;
      for (const line of lines.filter(Boolean)) {
        const said = JSON.parse(line) as { step?: string; answer?: T; error?: { code: string; message: string } };
        if (said.error) throw new ApiError(500, said.error.code, said.error.message);
        if (said.answer) return said.answer;
        if (said.step) onStep(said.step);
      }
      if (done) throw new ApiError(0, "cut", "The connection broke before the answer was here. Try again.");
    }
  } catch (e) {
    throw e instanceof ApiError || signal.aborted ? e : offline();
  }
}

let newest = 0;
function apply(data: Data) {
  const { me } = data;
  const before = useStore.getState();
  const same = before.me?.id === me?.id;
  // A person who just signed in starts in their own city, when they have only one.
  const place: Place = same ? before.place : me?.cities.length === 1 ? me.cities[0]! : "all";
  useStore.setState({ ...data, agency: me?.role === "agency" ? me.org_id : "", place, source: "live" });
}

/** Asks for the newest state. An older answer never replaces a newer one. */
export async function refresh() {
  if (useStore.getState().viewing) return;
  const turn = ++newest;
  try {
    const data = await api<Data>("/state");
    if (turn === newest) apply(data);
  } catch {
    if (turn === newest && useStore.getState().source !== "live") useStore.setState({ source: "failed" });
  }
}

/** Runs one change. `hold` keeps the button on the screen until its tick has been written. Null means it did not work. */
async function run<T = object>(path: string, method: "POST" | "PUT", body?: unknown, hold = false): Promise<T | null> {
  try {
    const { result, state } = await api<{ result: T; state: Data }>(path, method, body ?? {});
    const turn = ++newest;
    const show = () => { if (turn === newest) apply(state); };
    if (hold) setTimeout(show, 1100); else show();
    return result ?? ({} as T);
  } catch (e) {
    const problem = e as ApiError;
    toast.error("Not saved", problem.message);
    if ([401, 403, 409].includes(problem.status)) void refresh();
    return null;
  }
}

export type NewRoadwork = Pick<Roadwork, "title" | "city" | "road" | "purpose" | "line" | "start_date" | "end_date" | "earliest_start" | "latest_end" | "depth_m" | "width_m" | "lanes_closed" | "total_lanes">;
export type LineClash = { kind: Pair["kind"]; severity: Pair["severity"]; shared_length_m: number; yours: boolean; month: string; start_date?: string; end_date?: string };
export const act = {
  addRoadwork: (roadwork: NewRoadwork, status: "draft" | "in_review") => run<{ id: string }>("/roadworks", "POST", { ...roadwork, status }),
  move: (id: string, to: Status, reason = "", hold = false) => run(`/roadworks/${id}/move`, "POST", { to, reason }, hold),
  delay: (id: string, new_end: string, reason: string) => run<{ others: { title: string; back_to_review: boolean }[]; back_to_review: boolean }>(`/roadworks/${id}/delay`, "POST", { new_end, reason }),
  addNote: ({ roadwork_id, ...note }: Omit<Note, "id">) => run(`/roadworks/${roadwork_id}/notes`, "POST", note),
  suggestMerge: (a: string, b: string) => run<{ id: string }>("/merges", "POST", { a, b }),
  choose: (merge: string, option: string) => run(`/merges/${merge}/choose`, "POST", { option }),
  respond: (merge: string, answer: "accepted" | "declined", hold = false) => run(`/merges/${merge}/respond`, "POST", { answer }, hold),
  approveMerge: (merge: string) => run(`/merges/${merge}/approve`, "POST", {}, true),
  setRules: (rules: Rules) => run("/rules", "PUT", rules),
  setAi: (on: boolean) => run("/ai", "PUT", { on }),
  setOrg: (id: string, change: { on?: boolean; name?: string; cities?: string[] }) => run(`/orgs/${id}`, "PUT", change),
  addOrg: (org: { name: string; type: string; is_private: boolean; cities: string[] }) => run<{ id: string }>("/orgs", "POST", org),
  setPerson: (id: string, on: boolean) => run(`/people/${id}`, "PUT", { on }),
  addPerson: (person: { name: string; email: string; org_id: string }) => run<{ password: string }>("/people", "POST", person),
  newPassword: (id: string) => run<{ password: string }>(`/people/${id}/password`, "POST"),
  answerRequest: (id: string, yes: boolean, reason = "") => run<{ password?: string; person?: string; email?: string }>(`/requests/${id}`, "POST", { yes, reason }),
  addPhoto: (roadwork: string, photo: object) => run(`/roadworks/${roadwork}/photos`, "POST", photo),
  saveProfile: (profile: { name: string; picture: Arrived | null; remove_picture: boolean }) => run("/me", "PUT", profile, true),
  reset: () => run("/reset", "POST"),
};

export async function signIn(email: string, password: string = DEMO_PASSWORD): Promise<Me> {
  const { state } = await api<{ state: Data }>("/login", "POST", { email, password });
  newest++;
  apply(state);
  return state.me!;
}
export async function signOut() {
  const { state } = await api<{ state: Data }>("/logout", "POST", {});
  newest++;
  useStore.setState({ viewing: null });
  apply(state);
}

/** Shows the planner as somebody else sees it, for 15 minutes at most. The start and the end are in the change log. */
let lookEnds: ReturnType<typeof setTimeout> | undefined;
export async function lookAs(id: string, reason: string): Promise<Me> {
  const { state } = await api<{ state: Data }>(`/people/${id}/look`, "POST", { reason });
  newest++;
  useStore.setState({ viewing: { id, name: state.me!.name } });
  apply(state);
  clearTimeout(lookEnds);
  lookEnds = setTimeout(() => void stopLooking().then(() => toast.info("Looking has ended", "15 minutes are over.")), 900_000);
  return state.me!;
}
export async function stopLooking() {
  const id = useStore.getState().viewing?.id;
  clearTimeout(lookEnds);
  if (!id) return;
  try {
    const { state } = await api<{ state: Data }>(`/people/${id}/look/stop`, "POST", {});
    newest++;
    useStore.setState({ viewing: null });
    apply(state);
  } catch {
    useStore.setState({ viewing: null });
    await refresh();
  }
}

// ---- reading the state
export const worksIn = (orgs: Org[], id: string, place: Place) => place === "all" || Boolean(orgs.find((o) => o.id === id)?.cities.some((c) => covers(place, c)));
export type Tone = "working" | "planned" | "late" | "finished" | "waiting";
export const toneOf = (d: Roadwork): Tone =>
  isLate(d, SAMPLE_TODAY) ? "late" : d.status === "working" ? "working" : d.status === "approved" ? "planned" : d.status === "restored" || d.status === "closed" ? "finished" : "waiting";
export const isPublic = (d: Roadwork) => PUBLIC_STATUSES.includes(d.status);
export const orgName = (orgs: Org[], id: string) => orgs.find((o) => o.id === id)?.name ?? "Another agency";

/** The roadworks of the place that the menu shows. */
export function usePlaceRoadworks() {
  const roadworks = useStore((s) => s.roadworks);
  const place = useStore((s) => s.place);
  return useMemo(() => (place === "all" ? roadworks : roadworks.filter((d) => covers(place, d.city))), [roadworks, place]);
}

/** Everything the shared base needs, read in one place. */
export function useBase() {
  const pairs = useStore((s) => s.pairs);
  const merges = useStore((s) => s.merges);
  return useMemo(() => ({ pairs, merges }), [pairs, merges]);
}

export type Label = "ready" | "merge" | "fix";
/** The label of the fixed rules. The AI explains it, and can never make it milder. */
export function labelOf(roadwork: Roadwork, pairs: Pair[], rules: Rules): { label: Label; why: string } {
  const mine = pairs.filter((p) => p.a.id === roadwork.id || p.b.id === roadwork.id);
  if (mine.some((p) => p.kind === "repaired_recently")) return { label: "fix", why: "repaired" };
  if (roadwork.end_date > roadwork.latest_end) return { label: "fix", why: "latest" };
  if (noWorkHit(roadwork.start_date, roadwork.end_date, rules.no_work_periods)) return { label: "fix", why: "no_work" };
  if (mine.some((p) => p.severity === "high")) return { label: "merge", why: "high" };
  return { label: "ready", why: mine.length ? "low" : "clear" };
}
export type { Role };
