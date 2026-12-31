"use client";
import { Buildings, Key, SealCheck, type Icon } from "@phosphor-icons/react";
import type { Roadwork, Role } from "@/lib/sample/data";
import { orgName, useBase, useStore } from "@/lib/store";
import { CITIES } from "@/lib/places";
import { turnOf } from "@/lib/turn";
import { cn } from "@/lib/utils";

export const ROLE_ICON: Record<Role, Icon> = { agency: Buildings, city: SealCheck, admin: Key };
const DONE = ["approved", "working", "restored", "closed"];

/** The two sides of every roadwork, the same in every desk. */
export function Handoff({ roadwork, turnLabel = true }: { roadwork: Roadwork; turnLabel?: boolean }) {
  const base = useBase();
  const orgs = useStore((s) => s.orgs);
  const turn = turnOf(roadwork, base);
  const decided = DONE.includes(roadwork.status);
  const sides: { role: Role; name: string; text: string; done: boolean }[] = [
    { role: "agency", name: orgName(orgs, roadwork.org_id), text: roadwork.status === "draft" ? "Still a draft" : roadwork.status === "restored" || roadwork.status === "closed" ? "Work done, road repaired" : roadwork.status === "working" ? "Working now" : "Planned it", done: roadwork.status !== "draft" },
    { role: "city", name: CITIES[roadwork.city].office, text: roadwork.status === "rejected" ? "Rejected it" : roadwork.status === "closed" ? "Approved and closed" : roadwork.status === "restored" ? "Checks the repair" : decided ? "Approved it" : "Not decided yet", done: decided || roadwork.status === "rejected" },
  ];
  return (
    <ol className="grid grid-cols-2">
      {sides.map((s, i) => {
        const Mark = ROLE_ICON[s.role];
        const now = turnLabel && turn?.who === s.role;
        return (
          <li key={s.role} className="relative min-w-0 pr-2">
            {i < 1 ? <span aria-hidden className={cn("absolute top-[1.125rem] right-0 left-9 h-0.5", s.done ? "bg-primary" : "bg-line")} /> : null}
            <span className={cn("relative grid size-9 place-items-center rounded-full border-2 transition-colors duration-300", now ? "border-primary bg-highlight" : s.done ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-muted")}><Mark size={18} /></span>
            <span className="mt-1.5 block truncate text-sm font-medium" title={s.name}>{s.name}</span>
            <span className="block text-[0.8125rem] text-muted">{s.text}</span>
            <span className={cn("block text-[0.8125rem] font-semibold", !now && "invisible")}>Acts next</span>
          </li>
        );
      })}
    </ol>
  );
}
