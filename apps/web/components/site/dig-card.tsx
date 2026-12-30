"use client";
import Link from "next/link";
import type { MouseEvent } from "react";
import { TONE_ICON, TONE_TEXT } from "@/components/marks";
import { TONE_LABEL } from "@/lib/labels";
import { CITIES } from "@/lib/places";
import type { Dig } from "@/lib/sample/data";
import { toneOf } from "@/lib/store";
import { cn, showDay } from "@/lib/utils";

/** One line of the list: how it stands, where, and one date. The map shows the rest. On the map page only the camera moves. */
export function DigCard({ dig, active, onHover, onPick }: { dig: Dig; active?: boolean; onHover?: (id: string | null) => void; onPick?: (id: string) => void }) {
  const tone = toneOf(dig);
  const Mark = TONE_ICON[tone];
  const [word, day] = tone === "planned" ? ["from", dig.start_date] : tone === "finished" ? ["done", dig.end_date] : ["until", dig.end_date];
  return (
    <Link href={`/map?dig=${dig.id}`} scroll={!onPick} onClick={(e: MouseEvent) => { if (onPick && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); onPick(dig.id); } }} onPointerEnter={(e) => { if (e.pointerType === "mouse") onHover?.(dig.id); }} onPointerLeave={() => onHover?.(null)}
      className={cn("grid min-h-14 grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-3 border-b px-3.5 py-2 transition-colors duration-150 last:border-b-0 hover:bg-soft", active && "bg-soft")}>
      <Mark size={20} weight="fill" aria-label={TONE_LABEL[tone]} className={TONE_TEXT[tone]} />
      <span className="min-w-0 leading-snug"><span className="block truncate font-medium">{dig.road}</span><span className="block truncate text-sm text-muted">{CITIES[dig.city].name}</span></span>
      <span className="text-right text-sm whitespace-nowrap text-muted tabular-nums">{word} {showDay(day)}</span>
    </Link>
  );
}
