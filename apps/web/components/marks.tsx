"use client";
import {
  Barricade, CalendarBlank, CheckCircle, Clock, Drop, Eyeglasses, FlagCheckered, Flame, Hospital, Lightning, NotePencil, Pipe, Prohibit,
  Student, Storefront, TrafficCone, TrafficSignal, Train, WarningOctagon, Waves, Wheelchair, WifiHigh, XCircle, type Icon,
} from "@phosphor-icons/react";
import type { Purpose, Status } from "@/lib/core/types";
import type { NoteType } from "@/lib/sample/data";
import type { Tone } from "@/lib/store";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, TONE_LABEL } from "@/lib/labels";


export const PURPOSE_ICON: Record<Purpose, Icon> = {
  water: Drop, sewer: Pipe, drainage: Waves, gas: Flame, power: Lightning, internet: WifiHigh, metro: Train, road_repair: TrafficCone, road_safety: TrafficSignal,
};
export const STATUS_ICON: Record<Status, Icon> = {
  draft: NotePencil, in_review: Eyeglasses, approved: CalendarBlank, digging: Barricade, restored: CheckCircle, closed: FlagCheckered, rejected: XCircle, cancelled: Prohibit,
};
export const NOTE_ICON: Record<NoteType, Icon> = { school: Student, hospital: Hospital, market: Storefront, wheelchair: Wheelchair, event: CalendarBlank };
export const TONE_ICON: Record<Tone, Icon> = { digging: Barricade, planned: CalendarBlank, late: WarningOctagon, finished: CheckCircle, waiting: Clock };
export const TONE_TEXT: Record<Tone, string> = { digging: "text-digging", planned: "text-planned", late: "text-late", finished: "text-finished", waiting: "text-muted" };

export function ToneMark({ tone, className }: { tone: Tone; className?: string }) {
  const Mark = TONE_ICON[tone];
  return <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", className)}><Mark size={16} weight="fill" className={TONE_TEXT[tone]} />{TONE_LABEL[tone]}</span>;
}

/** What the desks show: the status, or late, which is worked out from the date. */
export type Stat = Status | "late";
export const STAT_LABEL: Record<Stat, string> = { ...STATUS_LABEL, late: "Late" };
/** One color for each status, the same in every table and graph of the desks. */
export const STAT_FILL: Record<Stat, string> = {
  draft: "var(--line)", in_review: "var(--line)", approved: "var(--tint)", digging: "var(--brand)", late: "var(--late)", restored: "var(--finished)", closed: "var(--primary)", rejected: "var(--line-strong)", cancelled: "var(--line-strong)",
};
export const fillOf = (stat: Stat) => (stat === "in_review" ? { className: "hatch" } : { style: { background: STAT_FILL[stat] } });

export function StatusMark({ stat, className }: { stat: Stat; className?: string }) {
  const fill = fillOf(stat);
  return <span className={cn("inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap", stat === "late" && "text-late", className)}><span aria-hidden className={cn("size-3 shrink-0 rounded-[4px]", fill.className)} style={fill.style} />{STAT_LABEL[stat]}</span>;
}
