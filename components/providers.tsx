"use client";
import { MotionConfig } from "motion/react";
import { Suspense, type ReactNode } from "react";
import { Toaster } from "./ui/toaster";
import { TooltipProvider } from "./ui/tooltip";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <Suspense>{children}</Suspense>
        <Toaster />
      </TooltipProvider>
    </MotionConfig>
  );
}
