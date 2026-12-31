"use client";
import { CaretRight, SignOut } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { Tip } from "@/components/ui/tooltip";
import type { Role } from "@/lib/sample/data";
import { cn } from "@/lib/utils";
import { HOME, isHere, NAV, useWaiting, type Entry } from "./nav";

const EASE = [0.22, 1, 0.36, 1] as const;
/** Groups open calmly, so the eye can follow. */
const FOLD = 0.75;
/** Rows light up at once and fade slowly, so moving the mouse down the list leaves a soft trail. */
const TRAIL = "transition-colors delay-75 duration-500 ease-out hover:delay-0 hover:duration-0";
const ROW = "relative flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm pointer-coarse:h-11";
/** The same slide as in Threatless: short, even, and one clock for everything that moves. */
const SLIDE = "duration-200 ease-linear motion-reduce:transition-none";
const Waits = ({ n }: { n: number }) => (n ? <span className="shrink-0 grid h-5.5 min-w-5.5 place-items-center rounded-md bg-primary px-1.5 text-xs font-semibold text-on-primary tabular-nums">{n}</span> : null);

function Links({ items }: { items: Entry[] }) {
  const path = usePathname();
  const waiting = useWaiting();
  const at = items.findIndex((e) => isHere(path, e.href));
  return (
    <ul className="relative">
      {/* One highlight that glides to the open page. It is as tall as a row, so 100% is one row further. */}
      <li aria-hidden className={cn("absolute inset-x-0 top-0 h-9 rounded-lg bg-soft transition-[translate,opacity] duration-500 ease-out pointer-coarse:h-11", at < 0 && "opacity-0")} style={{ translate: `0 ${Math.max(at, 0) * 100}%` }} />
      {items.map((e, i) => (
        <li key={e.href}><Tip text={e.tip} side="right">
          <Link href={e.href} aria-current={i === at ? "page" : undefined} className={cn(ROW, TRAIL, i === at ? "font-medium text-foreground" : "text-muted hover:bg-soft/70 hover:text-foreground")}>
            <e.icon size={18} className={cn("shrink-0", i === at && "text-primary")} /><span className="min-w-0 flex-1 truncate">{e.label}</span><Waits n={waiting[e.href] ?? 0} />
          </Link>
        </Tip></li>
      ))}
    </ul>
  );
}

/** Groups that fold. One is open at a time, and going to a page opens its group. A folded group still says how much waits inside. */
function Groups({ items }: { items: Entry[] }) {
  const path = usePathname();
  const waiting = useWaiting();
  const still = useReducedMotion();
  const names = [...new Set(items.map((e) => e.group!))];
  const here = items.find((e) => isHere(path, e.href))?.group ?? null;
  const [open, setOpen] = useState(here);
  const [last, setLast] = useState(here);
  if (here !== last) { setLast(here); if (here) setOpen(here); }
  return names.map((name) => {
    const shown = open === name, own = items.filter((e) => e.group === name);
    return (
      <div key={name}>
        <Tip text={shown ? "Fold this group" : "Show the pages in this group"} side="right">
          <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? null : name)} className={cn(ROW, TRAIL, "hover:bg-soft/70 hover:text-foreground", name === here && !shown ? "text-foreground" : "text-muted")}>
            <span className="min-w-0 flex-1 truncate">{name}</span>
            {shown ? null : <Waits n={own.reduce((sum, e) => sum + (waiting[e.href] ?? 0), 0)} />}
            <motion.span aria-hidden initial={false} animate={{ rotate: shown ? 90 : 0 }} transition={{ duration: still ? 0 : FOLD, ease: EASE }}><CaretRight size={14} /></motion.span>
          </button>
        </Tip>
        <motion.div inert={!shown} initial={false} className="overflow-clip [overflow-clip-margin:4px]" animate={{ height: shown ? "auto" : 0, opacity: shown ? 1 : 0 }}
          transition={{ height: { duration: still ? 0 : FOLD, ease: EASE }, opacity: shown ? { duration: 0.55, delay: still ? 0 : 0.12, ease: EASE } : { duration: 0.35, ease: EASE } }}>
          <div className="pb-1.5"><Links items={own} /></div>
        </motion.div>
      </div>
    );
  });
}

/** The logo with a line below it, the pages, and the way out with a line above it. */
function Body({ role, onLeave }: { role: Role; onLeave: () => void }) {
  const main = NAV[role].filter((e) => !e.group), more = NAV[role].filter((e) => e.group);
  return (
    <>
      <div className="flex h-14 shrink-0 items-center border-b px-5.5"><Link href={HOME[role]} aria-label="Oligoli, to the overview"><Logo className="h-8" /></Link></div>
      <nav aria-label="Pages" className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 pt-3">
        <Links items={main} />
        {more.length ? <div className="mt-3 border-t pt-3"><Groups items={more} /></div> : null}
      </nav>
      <div className="shrink-0 border-t px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"><Tip text="Go back to the sign-in page" side="right"><button type="button" onClick={onLeave} className={cn(ROW, TRAIL, "text-late hover:bg-bad")}><SignOut size={18} className="shrink-0" />Sign out</button></Tip></div>
    </>
  );
}

/**
 * The menu of every desk, at the left edge of the screen. Folded it is gone, without a strip of icons.
 * An empty spacer gives the room back to the page, and the menu itself lies fixed above it. Both move with the same clock, so no gap can open between them.
 * On a tablet there is no room beside the page, so the same button brings it in from the left.
 */
export function Sidebar({ role, folded, sheet, onSheet, onLeave }: { role: Role; folded: boolean; sheet: boolean; onSheet: (open: boolean) => void; onLeave: () => void }) {
  return (
    <>
      <div aria-hidden className={cn("hidden shrink-0 transition-[width] lg:block", SLIDE, folded ? "w-0" : "w-60")} />
      <aside inert={folded} className={cn("fixed inset-y-0 z-40 hidden h-svh w-60 flex-col border-r bg-surface transition-[left] lg:flex", SLIDE, folded ? "-left-60" : "left-0")}><Body role={role} onLeave={onLeave} /></aside>
      <Dialog.Root open={sheet} onOpenChange={onSheet}>
        <Dialog.Portal>
          <Dialog.Overlay className="dim fixed inset-0 z-50 bg-foreground/40" />
          <Dialog.Content aria-describedby={undefined} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) onSheet(false); }} className="drawer-left desk fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-float outline-none">
            <Dialog.Title className="sr-only">Pages</Dialog.Title>
            <Body role={role} onLeave={() => { onSheet(false); onLeave(); }} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
