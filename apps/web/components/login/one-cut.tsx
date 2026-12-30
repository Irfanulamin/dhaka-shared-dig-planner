"use client";
import { useState } from "react";
import { CutTimeline } from "@/components/site/shared-cut";

/** Three cuts become one while the pointer is on the picture, and after signing in. */
export function OneCut({ state }: { state: "idle" | "error" | "done" }) {
  const [near, setNear] = useState(false);
  return (
    <div className="relative grid flex-1 content-end p-5 pt-0 lg:p-10 lg:pb-16" onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}>
      <CutTimeline shared={near || state === "done"} wrong={state === "error"} className="text-on-primary [&_.bg-current]:opacity-90" />
    </div>
  );
}
