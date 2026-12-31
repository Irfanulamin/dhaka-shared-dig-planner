"use client";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** A short question with a yes and a no. In the middle on a computer, from the bottom on a phone. The no is where the keyboard starts. */
export function Ask({ open, title, text, yes, no, busy, danger, onYes, onNo }: { open: boolean; title: string; text: string; yes: string; no: string; busy: string; danger?: boolean; onYes: () => Promise<void>; onNo: () => void }) {
  const [working, setWorking] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={(on) => { if (!on && !working) onNo(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dim fixed inset-0 z-70 bg-foreground/40" />
        <Dialog.Content role="alertdialog" className="desk ask fixed inset-x-0 bottom-0 z-70 mx-auto rounded-t-[1.5rem] bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-float outline-none md:bottom-auto md:top-[34svh] md:w-100 md:rounded-[1.5rem] md:p-6">
          <Dialog.Title className="text-xl font-semibold tracking-[-0.015em] text-balance">{title}</Dialog.Title>
          <Dialog.Description className="mt-1.5 text-balance text-muted">{text}</Dialog.Description>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Button wide disabled={working} onClick={onNo}>{no}</Button>
            <Button wide disabled={working} onClick={async () => { setWorking(true); await onYes(); setWorking(false); }} className={cn(danger && "border-late bg-late text-surface hover:border-late hover:bg-late/90 desk:hover:bg-late/90")}>{working ? busy : yes}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
