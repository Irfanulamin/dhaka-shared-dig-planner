"use client";
import { Tooltip as T } from "radix-ui";
import type { ReactNode } from "react";

export const TooltipProvider = ({ children }: { children: ReactNode }) => (
  <T.Provider delayDuration={200} skipDelayDuration={300}>{children}</T.Provider>
);

export function Tip({ text, side = "top", children }: { text: string; side?: "top" | "right" | "bottom" | "left"; children: ReactNode }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} collisionPadding={8}
          className="grow z-70 max-w-60 origin-(--radix-tooltip-content-transform-origin) rounded-md bg-primary px-2.5 py-1.5 text-xs text-balance text-on-primary">
          {text}
          <T.Arrow className="fill-primary" />
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
