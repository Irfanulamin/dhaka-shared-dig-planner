import { Barricade, Buildings, ChatCircleText, ClipboardText, Database, Gauge, GitMerge, HandWaving, MapTrifold, PencilLine, Ruler, SquaresFour, UsersThree, type Icon } from "@phosphor-icons/react";
import { covers } from "@/lib/places";
import type { Role } from "@/lib/sample/data";
import { useBase, useStore } from "@/lib/store";
import { useTasks } from "./desk";

export type Entry = { href: string; label: string; short?: string; tip: string; icon: Icon; /** The group it folds into. The main pages have none. */ group?: string };
export const NAV: Record<Role, Entry[]> = {
  agency: [
    { href: "/agency", label: "Overview", tip: "How your roadworks are going", icon: SquaresFour },
    { href: "/agency/roadworks", label: "My roadworks", tip: "See and change your agency's roadworks", icon: Barricade },
    { href: "/agency/clashes", label: "Clashes", tip: "Roadworks that meet another agency's plan", icon: GitMerge },
    { href: "/agency/roadworks/new", label: "Plan a roadwork", tip: "Draw a new roadwork on the map", icon: PencilLine },
  ],
  city: [
    { href: "/city", label: "Overview", tip: "How all roadworks are going", icon: SquaresFour },
    { href: "/city/queue", label: "Review queue", short: "Queue", tip: "Approve or reject roadworks", icon: ClipboardText },
    { href: "/city/map", label: "Planning map", short: "Map", tip: "See which roads are closed on the days you choose", icon: MapTrifold },
  ],
  admin: [
    { href: "/admin", label: "Overview", tip: "How the whole country is going", icon: SquaresFour },
    { href: "/admin/roadworks", label: "All roadworks", tip: "Look into any roadwork", icon: Barricade },
    { href: "/admin/map", label: "Planning map", short: "Map", tip: "See which roads are closed on the days you choose", icon: MapTrifold },
    { href: "/admin/requests", label: "Requests to join", short: "Requests", tip: "Let new organisations in", icon: HandWaving, group: "People" },
    { href: "/admin/users", label: "Users", tip: "Who can sign in, and as what", icon: UsersThree, group: "People" },
    { href: "/admin/orgs", label: "Organisations", tip: "Agencies and city offices", icon: Buildings, group: "People" },
    { href: "/admin/rules", label: "Rules", tip: "Numbers used to find clashes", icon: Ruler, group: "Rules and AI" },
    { href: "/admin/ai", label: "AI suggestions", tip: "What the AI suggested, and what people decided", icon: ChatCircleText, group: "Rules and AI" },
    { href: "/admin/log", label: "Change log", tip: "Who changed what", icon: Database, group: "Records" },
    { href: "/admin/system", label: "System", tip: "What is connected, and what is used up today", icon: Gauge, group: "Records" },
  ],
};
export const PANEL: Record<Role, string> = { agency: "Agency desk", city: "City desk", admin: "Super admin" };
export const HOME: Record<Role, string> = { agency: "/agency", city: "/city", admin: "/admin" };

/** How much waits on each page. */
export function useWaiting(): Record<string, number> {
  const tasks = useTasks().length;
  const place = useStore((s) => s.place);
  const requests = useStore((s) => s.requests);
  const { pairs } = useBase();
  return { "/agency/roadworks": tasks, "/city/queue": tasks, "/admin/requests": requests.filter((r) => r.status === "waiting").length, "/agency/clashes": pairs.filter((p) => covers(place, p.a.city)).length };
}
export const isHere = (path: string, href: string) => path === href || (href === "/agency/clashes" && path.startsWith("/agency/merges"));
