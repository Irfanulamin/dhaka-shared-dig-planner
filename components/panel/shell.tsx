"use client";
import {
  Buildings, ClipboardText, Database, GitMerge, HandHeart, ListMagnifyingGlass, MapTrifold, PencilLine, Ruler, SidebarSimple, SquaresFour, UsersThree, ChatCircleText, ArrowSquareOut, type Icon,
} from "@phosphor-icons/react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import type { Role } from "@/lib/sample/data";
import { clashesOf, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

type Entry = { href: string; label: string; tip: string; icon: Icon; group?: number };
const NAV: Record<Role, Entry[]> = {
  agency: [
    { href: "/agency", label: "My digs", tip: "See and change your agency's digs", icon: ListMagnifyingGlass },
    { href: "/agency/clashes", label: "Clashes", tip: "Digs that meet another agency's plan", icon: GitMerge },
    { href: "/agency/digs/new", label: "Plan a dig", tip: "Draw a new dig on the map", icon: PencilLine, group: 1 },
  ],
  ngo: [{ href: "/ngo", label: "Digs to review", tip: "Add what the community needs", icon: HandHeart }],
  city: [
    { href: "/city", label: "Overview", tip: "How all digs are going", icon: SquaresFour },
    { href: "/city/queue", label: "Review queue", tip: "Approve or reject digs", icon: ClipboardText },
    { href: "/city/map", label: "Map over time", tip: "See which roads are open on a day", icon: MapTrifold, group: 1 },
  ],
  admin: [
    { href: "/admin/orgs", label: "Organisations", tip: "Agencies, groups and the city", icon: Buildings },
    { href: "/admin/users", label: "Users", tip: "Who can sign in, and as what", icon: UsersThree },
    { href: "/admin/rules", label: "Rules", tip: "Numbers used to find clashes", icon: Ruler, group: 1 },
    { href: "/admin/ai", label: "AI suggestions", tip: "What the AI suggested, and what people decided", icon: ChatCircleText, group: 1 },
    { href: "/admin/audit", label: "Change log", tip: "Who changed what", icon: Database, group: 1 },
  ],
};
const PANEL: Record<Role, string> = { agency: "Agency panel", ngo: "Community panel", city: "City panel", admin: "Super admin" };

function Menu({ role, onGo }: { role: Role; onGo?: () => void }) {
  const path = usePathname();
  const { digs, rules, agency, setAgency, orgs } = useStore();
  const list = useRef<HTMLUListElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const waiting = useMemo(() => ({
    "/city/queue": digs.filter((d) => d.status === "in_review").length,
    "/agency/clashes": clashesOf(digs, rules).filter((p) => p.a.org_id === agency || p.b.org_id === agency).length,
  }) as Record<string, number>, [digs, rules, agency]);
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (!pill.current) return;
    pill.current.style.opacity = row ? "1" : "0";
    if (row) { pill.current.style.top = `${row.offsetTop}px`; pill.current.style.height = `${row.offsetHeight}px`; }
  }, [path]);

  return (
    <div className="flex h-full w-60 flex-col bg-soft max-lg:w-full">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4"><Logo /><div className="min-w-0 leading-tight"><p className="truncate text-sm font-semibold">Dig Planner</p><p className="text-xs text-muted">{PANEL[role]}</p></div></div>
      <nav className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 py-3">
        <ul ref={list} className="relative isolate">
          <span ref={pill} aria-hidden className="absolute inset-x-0 -z-10 rounded-md bg-primary transition-[top,height] duration-500 ease-out" />
          {NAV[role].map((e, i, all) => {
            const here = path === e.href;
            return (
              <li key={e.href} className={cn(i > 0 && e.group !== all[i - 1]!.group && "mt-4")}>
                <Tip text={e.tip} side="right">
                  <Link href={e.href} onClick={onGo} aria-current={here ? "page" : undefined}
                    className={cn("flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors duration-500 hover:duration-0 pointer-coarse:h-11", here ? "text-on-primary" : "hover:bg-line/60")}>
                    <e.icon size={18} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{e.label}</span>
                    {waiting[e.href] ? <span className="tabular-nums">{waiting[e.href]}</span> : null}
                  </Link>
                </Tip>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="grid shrink-0 gap-2 border-t p-3">
        {role === "agency" ? (
          <Select compact label="View as this agency" placeholder="Choose one" value={agency} onChange={setAgency} choices={orgs.filter((o) => o.type === "agency").map((o) => ({ value: o.id, label: o.name, icon: Buildings }))} />
        ) : null}
        <Tip text="Leave this panel and open the public site" side="right"><Link href="/" className="flex h-8 items-center gap-2 px-1 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><ArrowSquareOut size={16} />Public map</Link></Tip>
      </div>
    </div>
  );
}

export function Shell({ folded: start, children }: { folded: boolean; children: ReactNode }) {
  const path = usePathname();
  const role = path.split("/")[1] as Role;
  const [folded, setFolded] = useState(start);
  const [sheet, setSheet] = useState(false);
  const title = NAV[role]?.find((e) => e.href === path)?.label ?? "Shared dig";
  const toggle = useCallback(() => {
    if (matchMedia("(width < 64rem)").matches) return setSheet((s) => !s);
    setFolded((f) => { document.cookie = `folded=${f ? 0 : 1};path=/;max-age=31536000;samesite=lax`; return !f; });
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") { e.preventDefault(); toggle(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [toggle]);

  return (
    <div className="flex min-h-svh">
      <aside inert={folded} className={cn("sticky top-0 hidden h-svh shrink-0 overflow-hidden transition-[width] duration-600 ease-out lg:block", folded ? "w-0" : "w-60 border-r")}><Menu role={role} /></aside>
      <Dialog.Root open={sheet} onOpenChange={setSheet}>
        <Dialog.Portal>
          <Dialog.Overlay className="dim fixed inset-0 z-50 bg-foreground/40" />
          <Dialog.Content aria-describedby={undefined} className="drawer-left fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-float"><Dialog.Title className="sr-only">Menu</Dialog.Title><Menu role={role} onGo={() => setSheet(false)} /></Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background px-4 sm:px-6">
          <Tip text="Fold or open the menu (Ctrl B)" side="bottom"><Button kind="ghost" size="icon" aria-label="Fold or open the menu" onClick={toggle}><SidebarSimple size={19} /></Button></Tip>
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="ml-auto truncate rounded-md bg-highlight px-2 py-1 text-xs font-medium">Simulated data<span className="max-sm:hidden">, nothing is saved</span></p>
        </div>
        <main className="mx-auto min-h-svh max-w-7xl px-4 py-7 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
