"use client";
import { MapTrifold } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const DESK = { agency: "/agency", city: "/city", admin: "/admin" };

const LINKS = [["/map", "Live map"], ["/ask", "Ask about a road"], ["/docs", "How it works"]] as const;

export function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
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
  const links = [...LINKS, [door, name] as const];

  return (
    <header ref={bar} className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 mx-auto max-w-6xl rounded-xl border bg-surface shadow-float">
      <nav className="flex h-14 items-center gap-1 pr-2 pl-3">
        <Link href="/" className="mr-auto flex min-w-0 items-center gap-2.5 font-semibold"><Logo /><span className="truncate">Dig Planner</span></Link>
        {LINKS.map(([href, key]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
            className={cn("h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors hover:text-foreground aria-[current]:bg-soft aria-[current]:text-foreground pointer-coarse:h-11", href === "/map" ? "flex text-foreground" : "hidden text-muted md:flex")}>{href === "/map" ? <MapTrifold size={18} aria-hidden /> : null}<span>{key}</span></Link>
        ))}
        <Button asChild kind="primary" className="ml-1 hidden md:inline-flex"><Link href={door}><span>{name}</span></Link></Button>
        <button type="button" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} className="relative size-11 shrink-0 md:hidden">
          {[0, 1, 2].map((i) => (
            <span key={i} className="absolute left-3 h-0.5 w-5 rounded-full bg-foreground transition-[translate,rotate,opacity] duration-400 ease-out"
              style={{ top: 21, translate: open ? "0 0" : `0 ${(i - 1) * 6}px`, rotate: open ? `${[45, 0, -45][i]}deg` : "0deg", opacity: open && i === 1 ? 0 : 1 }} />
          ))}
        </button>
      </nav>
      <div inert={!open} className="grid transition-[grid-template-rows] duration-450 ease-out md:hidden" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <ul className="overflow-hidden px-2">
          {links.map(([href, key], i) => (
            <li key={href} className={cn("transition-[opacity,translate] duration-350 ease-out last:pb-2", open ? "opacity-100" : "-translate-y-2 opacity-0")} style={{ transitionDelay: open ? `${0.08 + i * 0.04}s` : "0s" }}>
              <Link href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined}
                className={cn("flex h-12 items-center rounded-lg px-3 font-medium aria-[current]:bg-soft", href === door && "mt-1 justify-center bg-primary text-on-primary")}>{key}</Link>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
