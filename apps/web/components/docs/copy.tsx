"use client";
import { Copy } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Tick } from "@/components/ui/tick";
import { Tip } from "@/components/ui/tooltip";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** The copy icon melts into a written tick, and only when the copy worked. */
export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch { toast.error("Not copied", "Select the text and copy it by hand."); return; }
    clearTimeout(wait.current);
    setDone(true);
    wait.current = setTimeout(() => setDone(false), 1800);
  };
  const look = "col-start-1 row-start-1 transition-[opacity,filter,scale] duration-350 ease-out motion-reduce:scale-100 motion-reduce:blur-none";
  return (
    <Tip text={label}>
      <button type="button" onClick={copy} aria-label={label} className={cn("grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-150 hover:bg-tint pointer-coarse:size-11", className)}>
        <Copy size={16} className={cn(look, done && "scale-50 opacity-0 blur-[6px]")} />
        <span className={cn(look, !done && "scale-50 opacity-0 blur-[6px]")}><Tick on={done} /></span>
        <span role="status" className="sr-only">{done ? "Copied" : ""}</span>
      </button>
    </Tip>
  );
}

/** Commands to copy. Long lines wrap, so nothing scrolls sideways. */
export function Commands({ title, lines }: { title: string; lines: string[] }) {
  return (
    <figure className="min-w-0 rounded-2xl bg-soft p-4">
      <figcaption className="mb-2 flex min-h-8 items-center justify-between gap-3 font-medium">{title}<CopyButton text={lines.join("\n")} label="Copy these commands" /></figcaption>
      <pre className="font-mono text-[0.8125rem] leading-6 break-words whitespace-pre-wrap">{lines.map((l) => <code key={l} className="block pl-4 -indent-4">{l}</code>)}</pre>
    </figure>
  );
}
