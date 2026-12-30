"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const DESK = { agency: "/agency", city: "/city", admin: "/admin" };
const LINKS = [["/map", "Live map"], ["/ask", "Ask the AI"], ["/docs", "How it works"], ["/join", "For agencies"]] as const;

export function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState(false);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const look = () => setMoved(scrollY > 8);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const away = (e: PointerEvent) => !bar.current?.contains(e.target as Node) && setOpen(false);
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); };
  }, [open]);
  const role = useStore((s) => s.me?.role);
  const [door, name] = role ? [DESK[role], "My desk"] : ["/login", "Sign in"];
  // At the top of the front page the bar has no line, so it is one surface with the first screen.
  const line = path !== "/" || moved || open;

  return (
    <header ref={bar} className={cn("fixed inset-x-0 top-0 z-40 border-b bg-surface pt-[env(safe-area-inset-top)] transition-[border-color] duration-300", !line && "border-transparent")}>
      <nav className="mx-auto grid h-16 max-w-360 grid-cols-[1fr_auto] items-center px-5 md:h-20 md:grid-cols-[1fr_auto_1fr] md:px-[clamp(1.25rem,5vw,7.5rem)]">
        <Link href="/" className="text-h4 flex min-w-0 items-center gap-2.5 justify-self-start"><Logo className="size-8" /><span className="truncate">Dig Planner</span></Link>
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map(([href, label]) => (
            <li key={href}><Link href={href} aria-current={path === href ? "page" : undefined}
              className="flex h-9 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap text-muted transition-colors hover:bg-soft hover:text-foreground aria-[current]:bg-[#ecefec] aria-[current]:text-foreground lg:px-4 pointer-coarse:h-11">{label}</Link></li>
          ))}
        </ul>
        <div className="hidden justify-self-end md:block"><Button asChild kind="primary" className="h-11 px-5"><Link href={door}>{name}</Link></Button></div>
        <button type="button" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} className="relative -mr-3 size-11 shrink-0 md:hidden">
          {[0, 1, 2].map((i) => (
            <span key={i} className="absolute left-3 h-0.5 w-5 rounded-full bg-foreground transition-[translate,rotate,opacity] duration-400 ease-out"
              style={{ top: 21, translate: open ? "0 0" : `0 ${(i - 1) * 6}px`, rotate: open ? `${[45, 0, -45][i]}deg` : "0deg", opacity: open && i === 1 ? 0 : 1 }} />
          ))}
        </button>
      </nav>
      <div inert={!open} className="grid transition-[grid-template-rows] duration-450 ease-out md:hidden" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <ul className="overflow-hidden px-5">
          {[...LINKS, [door, name] as const].map(([href, label], i) => (
            <li key={href} className={cn("transition-[opacity,translate] duration-350 ease-out last:pt-3 last:pb-5", open ? "opacity-100" : "-translate-y-2 opacity-0")} style={{ transitionDelay: open ? `${0.08 + i * 0.04}s` : "0s" }}>
              {href === door
                ? <Button asChild kind="primary" size="lg" wide><Link href={href} onClick={() => setOpen(false)}>{label}</Link></Button>
                : <Link href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined} className="text-h4 flex h-13 items-center border-b aria-[current]:text-primary-hover">{label}</Link>}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
