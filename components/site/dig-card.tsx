"use client";
import Link from "next/link";
import { PURPOSE_ICON, ToneMark } from "@/components/marks";
import type { Dig } from "@/lib/sample/data";
import { orgName, toneOf, useStore } from "@/lib/store";
import { CITIES } from "@/lib/places";
import { cn, showDate } from "@/lib/utils";
import { PURPOSE_LABEL } from "@/lib/labels";

export function DigCard({ dig, active, onHover }: { dig: Dig; active?: boolean; onHover?: (id: string | null) => void }) {
  const orgs = useStore((s) => s.orgs);
  const tone = toneOf(dig);
  const Purpose = PURPOSE_ICON[dig.purpose];
  const when = tone === "planned" ? `Starts ${showDate(dig.start_date)}`
    : tone === "finished" ? `Finished ${showDate(dig.end_date)}` : `Until ${showDate(dig.end_date)}`;
  return (
    <Link href={`/road/${dig.id}`} onPointerEnter={() => onHover?.(dig.id)} onPointerLeave={() => onHover?.(null)} onFocus={() => onHover?.(dig.id)} onBlur={() => onHover?.(null)}
      className={cn("grid gap-1 border-b px-4 py-3.5 transition-colors duration-150 last:border-b-0 hover:bg-soft", active && "bg-soft")}>
      <span className="flex items-baseline justify-between gap-3"><span className="truncate"><span className="font-semibold">{dig.road}</span><span className="text-muted">, {CITIES[dig.city].name}</span></span><ToneMark tone={tone} /></span>
      <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted"><Purpose size={16} className="shrink-0" /><span className="truncate">{PURPOSE_LABEL[dig.purpose]}, {orgName(orgs, dig.org_id)}</span></span>
      <span className="text-sm text-muted tabular-nums">{when}</span>
    </Link>
  );
}
