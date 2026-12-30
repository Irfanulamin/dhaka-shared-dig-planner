"use client";
import { X } from "@phosphor-icons/react";
import { Dialog } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { Button } from "./button";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** From the right on a computer, from the bottom on a phone, where pulling the top down closes it. */
export function Sheet({ open, onClose, title, description, closeLabel, children, footer }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  const pull = (y: number) => Math.max(0, y - (from.current ?? y));

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dim fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content ref={box}
          className="drawer fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col rounded-t-xl bg-surface shadow-float md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[min(46rem,92vw)] md:rounded-none">
          <header
            className="relative flex shrink-0 touch-none items-start gap-3 border-b px-5 pt-6 pb-4 md:touch-auto md:pt-5"
            onPointerDown={(e) => {
              if (e.pointerType !== "touch" || (e.target as HTMLElement).closest("button")) return;
              from.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (from.current !== null && box.current) box.current.style.translate = `0 ${pull(e.clientY)}px`;
            }}
            onPointerUp={(e) => {
              if (from.current === null || !box.current) return;
              const far = pull(e.clientY) > 110;
              from.current = null;
              if (far) return onClose();
              box.current.style.transition = "translate 0.35s var(--ease-out)";
              box.current.style.translate = "";
            }}
          >
            <span aria-hidden className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-line-strong md:hidden" />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
              <Dialog.Description className="text-sm text-balance text-muted">{description}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button kind="ghost" size="icon" aria-label={closeLabel}><X size={18} /></Button></Dialog.Close>
          </header>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
          {footer ? <footer className="shrink-0 border-t bg-soft px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</footer> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
