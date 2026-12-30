import { cn } from "@/lib/utils";
import { DOTS, LETTERS, WORDMARK_BOX } from "@/lib/wordmark";

/** The Oligoli logo. The letters take the text color, so it also works on dark green. The g hangs down, so the word is moved a little to look centered. */
export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox={WORDMARK_BOX} role="img" aria-label="Oligoli" className={cn("h-9 w-auto shrink-0 translate-y-[9%] text-primary", className)}>
    <path d={LETTERS.join("")} fill="currentColor" fillRule="evenodd" />
    <path d={DOTS.join("")} className="fill-highlight" />
  </svg>
);
