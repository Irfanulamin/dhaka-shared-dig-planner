"use client";
import { WifiSlash } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import { Suspense, useEffect, type ReactNode } from "react";
import { startPwa, useInstall } from "@/lib/pwa";
import { refresh, useStore } from "@/lib/store";
import { Toaster } from "./ui/toaster";
import { TooltipProvider } from "./ui/tooltip";

function OfflineLine() {
  const offline = useInstall((s) => s.offline);
  return (
    <p role="status" className={`pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-70 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm text-on-primary shadow-float transition-[opacity,translate] duration-350 ease-out ${offline ? "opacity-100" : "translate-y-3 opacity-0"}`}>
      {offline ? <><WifiSlash size={18} className="shrink-0" />No internet. You see the roadworks saved on this device.</> : null}
    </p>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    void useStore.persist.rehydrate();
    void refresh();
    // What the other two sides did shows up without a reload.
    const look = () => { if (document.visibilityState === "visible" && navigator.onLine) void refresh(); };
    const every = setInterval(look, 45_000);
    document.addEventListener("visibilitychange", look);
    addEventListener("online", look);
    const stop = startPwa();
    return () => { clearInterval(every); document.removeEventListener("visibilitychange", look); removeEventListener("online", look); stop(); };
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <Suspense>{children}</Suspense>
        <OfflineLine />
        <Toaster />
      </TooltipProvider>
    </MotionConfig>
  );
}
