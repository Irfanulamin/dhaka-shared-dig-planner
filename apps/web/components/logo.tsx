import { cn } from "@/lib/utils";

/** Two planned digs join and become one shared cut. The same drawing is in scripts/make-icons.mjs. */
export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden className={cn("size-7 shrink-0", className)}>
    <rect width="64" height="64" rx="15" className="fill-primary" />
    <path d="M12 18H18C27 18 27 32 36 32M12 46H18C27 46 27 32 36 32" className="stroke-on-primary" strokeWidth="7" strokeLinecap="round" />
    <path d="M36 32H51" className="stroke-highlight" strokeWidth="13" strokeLinecap="round" />
  </svg>
);
