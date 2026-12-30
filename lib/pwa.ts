"use client";
import { create } from "zustand";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let waiting: InstallEvent | null = null;

export const useInstall = create<{ ready: boolean; installed: boolean; offline: boolean }>()(() => ({ ready: false, installed: false, offline: false }));

export async function installNow() {
  if (!waiting) return false;
  await waiting.prompt();
  await waiting.userChoice;
  waiting = null;
  useInstall.setState({ ready: false });
  return true;
}

/** Starts the offline part and listens for the browser's install window. Returns a clean up. */
export function startPwa(pages: string[]) {
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  useInstall.setState({ installed: standalone, offline: !navigator.onLine });
  const offer = (e: Event) => { e.preventDefault(); waiting = e as InstallEvent; useInstall.setState({ ready: true }); };
  const done = () => useInstall.setState({ installed: true, ready: false });
  const net = () => useInstall.setState({ offline: !navigator.onLine });
  addEventListener("beforeinstallprompt", offer);
  addEventListener("appinstalled", done);
  addEventListener("online", net);
  addEventListener("offline", net);

  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
    void navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`, { updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Files that this page loaded before the worker was ready, such as the map's code.
        const files = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.startsWith(location.origin) && /\/_next\/static\/|\/maplibre\/|\/icons\//.test(u));
        reg.active?.postMessage({ type: "keep", pages, files });
      })
      .catch(() => { /* The site works the same without it, only not offline. */ });
  }
  return () => {
    removeEventListener("beforeinstallprompt", offer);
    removeEventListener("appinstalled", done);
    removeEventListener("online", net);
    removeEventListener("offline", net);
  };
}
