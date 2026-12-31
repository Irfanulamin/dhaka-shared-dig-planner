import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const KINDS = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  plain: "border border-line bg-surface hover:border-line-strong hover:bg-soft",
  ghost: "hover:bg-soft",
  danger: "border border-line bg-surface text-late hover:border-late desk:hover:bg-bad",
};
const SIZES = {
  lg: "h-13 px-6 text-base",
  md: "h-10 px-4 text-sm pointer-coarse:h-11 desk:h-11 desk:px-5 desk:text-[0.9375rem]",
  sm: "h-8 px-3 text-[0.8125rem] pointer-coarse:h-11 desk:h-9 desk:px-3.5 desk:text-sm desk:pointer-coarse:h-11",
  icon: "size-8 pointer-coarse:size-11 desk:size-11",
};

type Props = ComponentProps<"button"> & {
  kind?: keyof typeof KINDS;
  size?: keyof typeof SIZES;
  /** A wide button answers with color only. Shrinking it looks like a shake. */
  wide?: boolean;
  asChild?: boolean;
};

export function Button({ kind = "plain", size = "md", wide, asChild, className, ...props }: Props) {
  const Tag = asChild ? Slot.Root : "button";
  return (
    <Tag
      type={asChild ? undefined : "button"}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none",
        "transition-[background-color,border-color,color,scale] duration-150 disabled:pointer-events-none disabled:opacity-50",
        KINDS[kind], SIZES[size], wide ? "w-full" : "active:scale-[0.97]", className,
      )}
      {...props}
    />
  );
}
