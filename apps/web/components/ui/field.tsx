"use client";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Select, type Choice } from "./select";

const box = "w-full rounded-md border border-line-strong bg-surface px-3 text-base transition-colors duration-150 placeholder:text-muted hover:bg-soft/50 aria-invalid:border-late aria-invalid:text-late aria-invalid:ring-3 aria-invalid:ring-late/15";

/** The line under every field is always there, so an error never pushes the next field down. */
export function Frame({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      <p id={`${id}-line`} role={error ? "alert" : undefined} className={cn("mt-1 min-h-5 text-[0.8125rem] leading-5", error ? "text-late" : "text-muted")}>{error ?? hint}</p>
    </div>
  );
}

type Shared = { label: string; placeholder: string; hint?: string; error?: string };

export function Field({ label, hint, error, type = "text", showLabel, className, ...props }: Shared & ComponentProps<"input"> & { showLabel?: string }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input id={id} type={type === "password" && shown ? "text" : type} aria-invalid={Boolean(error)} aria-describedby={`${id}-line`}
          className={cn(box, "h-11 desk:h-12", type === "password" && "pr-12", className)} {...props} />
        {type === "password" ? (
          <button type="button" aria-label={showLabel} aria-pressed={shown} onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted transition-colors hover:text-foreground">
            {[Eye, EyeSlash].map((Icon, i) => (
              <Icon key={i} size={18} className={cn("col-start-1 row-start-1 transition-[opacity,scale,filter] duration-350 ease-out",
                shown === Boolean(i) ? "scale-100 opacity-100 blur-none" : "scale-50 opacity-0 blur-[6px]")} />
            ))}
          </button>
        ) : null}
      </div>
    </Frame>
  );
}

export function TextArea({ label, hint, error, className, ...props }: Shared & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <textarea id={id} rows={3} aria-invalid={Boolean(error)} aria-describedby={`${id}-line`} className={cn(box, "block resize-none py-2.5", className)} {...props} />
    </Frame>
  );
}

export function SelectField({ label, hint, error, ...props }: Shared & { value: string; onChange: (v: string) => void; choices: Choice[] }) {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <Select id={id} label={label} invalid={Boolean(error)} {...props} />
    </Frame>
  );
}

/** Only the look of the switch, for a whole row that is one button. */
export function Knob({ on }: { on: boolean }) {
  return (
    <span className={cn("relative block h-6 w-11 shrink-0 rounded-full transition-colors duration-200", on ? "bg-primary-hover" : "bg-line-strong")}>
      {/* The front edge arrives first and the back edge catches up, so the knob stretches on its way. */}
      <span className="absolute inset-y-[3px] rounded-full bg-surface"
        style={{
          left: on ? 23 : 3, right: on ? 3 : 23,
          transition: `left ${on ? 0.5 : 0.22}s var(--ease-out), right ${on ? 0.22 : 0.5}s var(--ease-out)`,
        }} />
    </span>
  );
}

export const Toggle = ({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="relative pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-2.5 shrink-0 rounded-full"><Knob on={on} /></button>
);
