"use client";
import { Check, Copy } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { Toggle } from "@/components/ui/field";
import { Tip } from "@/components/ui/tooltip";
import { CITIES, CITY_KEYS, type City } from "@/lib/places";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export const Access = ({ on, name, what, onChange, locked }: { on: boolean; name: string; what: string; onChange: (on: boolean) => void; locked?: string }) => locked ? (
  <Tip text={locked}><span tabIndex={0} className="text-[0.8125rem] text-muted">{on ? "Always on" : "Off"}</span></Tip>
) : (
  <Tip text={on ? `Stop ${what}` : `Allow ${what}`}><span className="inline-flex items-center gap-2.5"><Toggle on={on} label={`${name}: ${what}`} onChange={onChange} /><span className="w-8 text-[0.8125rem] max-sm:hidden">{on ? "On" : "Off"}</span></span></Tip>
);

export const citiesText = (cities: readonly City[]) => (cities.length === CITY_KEYS.length ? "all cities" : cities.map((c) => CITIES[c].name).join(", "));

const TIME = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
export const lastSeen = (at?: string | null) => (at ? TIME.format(new Date(at)) : "Never");

/** A new password is shown once and never saved where somebody can read it again. */
export function OnePassword({ name, email, password }: { name: string; email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <div className="rounded-lg border bg-soft p-4">
      <p className="text-pretty">{name} can sign in now as <span className="font-medium">{email}</span> with this password. It is shown only once, so pass it on now.</p>
      <p className="mt-3 flex items-center gap-1.5"><span className="rounded-md border bg-surface px-4 py-2.5 text-xl font-semibold select-all">{password}</span>
        <Tip text="Copy the password"><button type="button" aria-label="Copy the password" className="grid size-11 place-items-center rounded-md transition-colors hover:bg-line/60" onClick={async () => {
          try { await navigator.clipboard.writeText(password); } catch { toast.error("Not copied", "Select the password and copy it by hand."); return; }
          setCopied(true);
          clearTimeout(wait.current);
          wait.current = setTimeout(() => setCopied(false), 1800);
        }}>{[Copy, Check].map((Mark, i) => <Mark key={i} size={20} className={cn("col-start-1 row-start-1 transition-[opacity,scale,filter] duration-350 ease-out", copied === Boolean(i) ? "scale-100 opacity-100 blur-none" : "scale-50 opacity-0 blur-[6px]")} />)}</button></Tip>
        <span role="status" className="sr-only">{copied ? "Copied" : ""}</span></p>
    </div>
  );
}
