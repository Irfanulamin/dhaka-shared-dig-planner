"use client";
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useToasts, type ToastItem } from "@/lib/toast";
import { cn } from "@/lib/utils";

const LOOK = {
  success: { icon: CheckCircle, tint: "bg-[color-mix(in_oklch,var(--finished)_14%,var(--surface))]", mark: "text-finished", bar: "bg-finished" },
  error: { icon: WarningCircle, tint: "bg-[color-mix(in_oklch,var(--late)_14%,var(--surface))]", mark: "text-late", bar: "bg-late" },
  info: { icon: Info, tint: "bg-[color-mix(in_oklch,var(--planned)_14%,var(--surface))]", mark: "text-planned", bar: "bg-planned" },
};

function Item({ item }: { item: ToastItem }) {
  const close = useToasts((s) => s.close);
  const look = LOOK[item.kind];
  const seconds = Math.min(10, 4 + (item.title.length + (item.text?.length ?? 0)) / 25);
  return (
    <motion.li layout initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      role={item.kind === "error" ? "alert" : "status"}
      className={cn("group relative flex w-fit max-w-80 items-start gap-2.5 overflow-hidden rounded-xl py-3 pr-2 pl-3 shadow-float", look.tint)}>
      <look.icon size={20} weight="fill" className={cn("mt-0.5 shrink-0", look.mark)} />
      <div className="min-w-0 pb-0.5 text-sm">
        <p className="font-semibold">{item.title}{item.count > 1 ? <span className="ml-2 font-normal tabular-nums">x{item.count}</span> : null}</p>
        {item.text ? <p className="text-balance">{item.text}</p> : null}
      </div>
      <button type="button" aria-label="Close" onClick={() => close(item.id)} className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-foreground/10 pointer-coarse:size-11"><X size={14} /></button>
      {item.kind === "error" ? null : (
        <span key={item.count} onAnimationEnd={() => close(item.id)} aria-hidden
          className={cn("timer absolute inset-x-0 bottom-0 h-[5px] origin-left group-hover:[animation-play-state:paused]", look.bar)}
          style={{ animation: `time-left ${seconds}s linear forwards` }} />
      )}
    </motion.li>
  );
}

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <ol className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-80 flex flex-col items-end gap-2 transition-[bottom] duration-300 max-md:in-[body:has(.tabbar)]:bottom-[calc(6rem+env(safe-area-inset-bottom))]">
      <AnimatePresence>{items.map((item) => <Item key={item.id} item={item} />)}</AnimatePresence>
    </ol>
  );
}
