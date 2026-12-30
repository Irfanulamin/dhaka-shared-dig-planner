"use client";
import { Buildings, HandHeart, SealCheck, type Icon } from "@phosphor-icons/react";
import type { Dig, Role } from "@/lib/sample/data";
import { orgName, useBase, useStore } from "@/lib/store";
import { count } from "@/lib/labels";
import { CITIES } from "@/lib/places";
import { turnOf } from "@/lib/turn";
import { cn } from "@/lib/utils";

export const ROLE_ICON: Record<Role, Icon> = { agency: Buildings, ngo: HandHeart, city: SealCheck };
const DONE = ["approved", "digging", "restored", "closed"];

/** The same three sides on every dig, in every panel and on the public page. */
export function Handoff({ dig, turnLabel = true }: { dig: Dig; turnLabel?: boolean }) {
  const base = useBase();
  const orgs = useStore((s) => s.orgs);
  const turn = turnOf(dig, base);
  const notes = base.notes.filter((n) => n.dig_id === dig.id).length;
  const looked = base.checked[`${dig.id}:restored`] ?? base.checked[`${dig.id}:in_review`];
  const decided = DONE.includes(dig.status);
  const sides: { role: Role; name: string; text: string; done: boolean }[] = [
    { role: "agency", name: orgName(orgs, dig.org_id), text: dig.status === "draft" ? "Still a draft" : dig.status === "restored" || dig.status === "closed" ? "Dug and repaired" : dig.status === "digging" ? "Digging now" : "Planned it", done: dig.status !== "draft" },
    { role: "ngo", name: "Community groups", text: looked === "problem" ? "Repair is bad" : notes ? `${count(notes, "note")} added` : looked ? "No concerns" : decided ? "No note" : "Not looked at yet", done: Boolean(notes || looked) },
    { role: "city", name: CITIES[dig.city].office, text: dig.status === "rejected" ? "Rejected it" : dig.status === "closed" ? "Approved and closed" : decided ? "Approved it" : "Not decided yet", done: decided || dig.status === "rejected" },
  ];
  return (
    <ol className="grid grid-cols-3">
      {sides.map((s, i) => {
        const Mark = ROLE_ICON[s.role];
        const now = turnLabel && turn?.who === s.role;
        return (
          <li key={s.role} className="relative min-w-0 pr-2">
            {i < 2 ? <span aria-hidden className={cn("absolute top-[1.125rem] right-0 left-9 h-0.5", s.done ? "bg-foreground" : "bg-line")} /> : null}
            <span className={cn("relative grid size-9 place-items-center rounded-full border-2 transition-colors duration-300", now ? "border-foreground bg-highlight" : s.done ? "border-foreground bg-foreground text-on-primary" : "border-line bg-surface text-muted")}><Mark size={18} /></span>
            <span className="mt-1.5 block truncate text-sm font-medium" title={s.name}>{s.name}</span>
            <span className="block text-[0.8125rem] text-muted">{s.text}</span>
            <span className={cn("block text-[0.8125rem] font-semibold", !now && "invisible")}>Acts next</span>
          </li>
        );
      })}
    </ol>
  );
}
