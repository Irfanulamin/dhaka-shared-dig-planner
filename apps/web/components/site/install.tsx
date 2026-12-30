"use client";
import { DeviceMobile, DotsThreeVertical, Export, PlusSquare } from "@phosphor-icons/react";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { installNow, useInstall } from "@/lib/pwa";

const none = () => () => {};

/** Android and Chrome open their own install window. An iPhone has none, so the steps are shown. */
export function InstallButton({ wide }: { wide?: boolean }) {
  const ready = useInstall((s) => s.ready);
  const [help, setHelp] = useState(false);
  const iphone = useSyncExternalStore(none, () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), () => false);
  const steps = iphone
    ? [{ icon: Export, text: "Open this page in Safari and press Share" }, { icon: PlusSquare, text: "Press Add to Home Screen" }, { icon: DeviceMobile, text: "Press Add, then open Dig Planner from your home screen" }]
    : [{ icon: DotsThreeVertical, text: "Open the menu of your browser" }, { icon: PlusSquare, text: "Press Install app or Add to Home screen" }, { icon: DeviceMobile, text: "Open Dig Planner from your home screen" }];
  return (
    <>
      <Button wide={wide} onClick={async () => { if (!ready || !(await installNow())) setHelp(!ready); }}><DeviceMobile size={18} />Put it on my phone</Button>
      <Sheet open={help} onClose={() => setHelp(false)} title="Put Dig Planner on your phone" description="It opens like any other app, also without internet." closeLabel="Close the steps">
        <ol className="grid gap-5">{steps.map((s, i) => <li key={s.text} className="flex items-center gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-lg bg-soft"><s.icon size={24} /></span><span><span className="font-semibold tabular-nums">{i + 1}. </span>{s.text}</span></li>)}</ol>
      </Sheet>
    </>
  );
}

export function InstallCard() {
  const installed = useInstall((s) => s.installed);
  if (installed) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-xl bg-highlight p-5 sm:p-6">
      <Image src="/icons/icon-192.png" alt="" width={56} height={56} />
      <div className="min-w-56 flex-1"><h2 className="text-lg font-semibold">Keep the map on your phone</h2><p className="text-pretty">Open it once with internet, and the digs are there without internet too.</p></div>
      <InstallButton />
    </div>
  );
}
