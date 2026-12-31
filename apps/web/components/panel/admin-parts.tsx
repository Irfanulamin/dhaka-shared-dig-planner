"use client";
import { Check, Copy } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { Toggle } from "@/components/ui/field";
import { Tip } from "@/components/ui/tooltip";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export const Access = ({ on, name, what, onChange, locked }: { on: boolean; name: string; what: string; onChange: (on: boolean) => void; locked?: string }) => locked ? (
  <Tip text={locked}><span tabIndex={0} className="text-[0.8125rem] text-muted">{on ? "Always on" : "Off"}</span></Tip>
) : (
  <Tip text={on ? `Stop ${what}` : `Allow ${what}`}><span className="inline-flex items-center gap-2.5"><Toggle on={on} label={`${name}: ${what}`} onChange={onChange} /><span className="w-8 text-[0.8125rem] max-sm:hidden">{on ? "On" : "Off"}</span></span></Tip>
);

/** A new password is shown once and never saved where somebody can read it again. */
export function OnePassword({ name, email, password }: { name: string; email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <div className="rounded-2xl bg-mint p-4">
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
