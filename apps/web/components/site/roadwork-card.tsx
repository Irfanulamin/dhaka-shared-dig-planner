"use client";
import Link from "next/link";
import type { MouseEvent } from "react";
import { PURPOSE_ICON, StatusMark, TONE_ICON, TONE_TEXT } from "@/components/marks";
import { Round } from "@/components/panel/parts";
import { TONE_LABEL } from "@/lib/labels";
import { CITIES } from "@/lib/places";
import type { Roadwork } from "@/lib/sample/data";
import { orgName, toneOf, useStore } from "@/lib/store";
import { cn, showDay } from "@/lib/utils";

/** One line of the list: how it stands, where, and one date. The map shows the rest. On the map page only the camera moves. */
export function RoadworkCard({ roadwork, active, chosen, inList, onHover, onPick }: { roadwork: Roadwork; active?: boolean; /** The same row as in the lists of the desks: the kind of work on the left, its status on the right. */ inList?: boolean; /** Its details are open on the map. */ chosen?: boolean; onHover?: (id: string | null) => void; onPick?: (id: string) => void }) {
  const tone = toneOf(roadwork);
  const orgs = useStore((s) => s.orgs);
  const Mark = TONE_ICON[tone];
  const [word, day] = tone === "planned" ? ["from", roadwork.start_date] : tone === "finished" ? ["done", roadwork.end_date] : ["until", roadwork.end_date];
  if (inList) return (
    <Link href={`/map?roadwork=${roadwork.id}`} className="grid min-h-13 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[0.875rem] px-2 py-1.5 transition-colors duration-150 hover:bg-soft">
      <Round icon={PURPOSE_ICON[roadwork.purpose]} className="size-9" />
      <span className="min-w-0 leading-snug"><span className="block truncate font-medium">{roadwork.road}</span><span className="block truncate text-[0.8125rem] text-muted">{CITIES[roadwork.city].name}, {orgName(orgs, roadwork.org_id)}</span></span>
      <span className="grid justify-items-end gap-0.5"><StatusMark stat={tone === "late" ? "late" : roadwork.status} className="text-[0.8125rem]" /><span className="text-xs whitespace-nowrap text-muted tabular-nums">{word} {showDay(day)}</span></span>
    </Link>
  );
  return (
    <Link href={`/map?roadwork=${roadwork.id}`} aria-current={chosen || undefined} scroll={!onPick} onClick={(e: MouseEvent) => { if (onPick && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); onPick(roadwork.id); } }} onPointerEnter={(e) => { if (e.pointerType === "mouse") onHover?.(roadwork.id); }} onPointerLeave={() => onHover?.(null)}
      className={cn("grid min-h-14 grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-3 py-2 transition-colors duration-150 hover:bg-soft", onPick ? "rounded-md px-3" : "border-b px-3.5 last:border-b-0", active && "bg-soft", chosen && "bg-mint hover:bg-mint")}>
      <Mark size={20} weight="fill" aria-label={TONE_LABEL[tone]} className={TONE_TEXT[tone]} />
      <span className="min-w-0 leading-snug"><span className="block truncate font-medium">{roadwork.road}</span><span className="block truncate text-sm text-muted">{CITIES[roadwork.city].name}, {orgName(orgs, roadwork.org_id)}</span></span>
      <span className="text-right text-sm whitespace-nowrap text-muted tabular-nums">{word} {showDay(day)}</span>
    </Link>
  );
}
