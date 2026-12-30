"use client";
import {
  ArrowCounterClockwise, Buildings, ClipboardText, Database, GitMerge, HandHeart, ListMagnifyingGlass, MapPin, MapTrifold, PencilLine, Ruler, SidebarSimple, SquaresFour, UsersThree, ChatCircleText, ArrowSquareOut, type Icon,
} from "@phosphor-icons/react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { SAMPLE_TODAY, type Role } from "@/lib/sample/data";
import { CITIES, CITY_KEYS, placeName, type Place } from "@/lib/places";
import { useBase, usePlaceDigs, useStore, worksIn } from "@/lib/store";
import { toast } from "@/lib/toast";
import { isTask, turnOf } from "@/lib/turn";
import { cn } from "@/lib/utils";
import { ROLE_ICON } from "./handoff";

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
    { href: "/city/map", label: "Map over time", tip: "See which roads are open on a day", icon: MapTrifold },
    { href: "/city/users", label: "Users", tip: "Who can sign in, and as what", icon: UsersThree, group: 1 },
    { href: "/city/orgs", label: "Organisations", tip: "Agencies, groups and the city", icon: Buildings, group: 1 },
    { href: "/city/rules", label: "Rules", tip: "Numbers used to find clashes", icon: Ruler, group: 2 },
    { href: "/city/ai", label: "AI suggestions", tip: "What the AI suggested, and what people decided", icon: ChatCircleText, group: 2 },
    { href: "/city/log", label: "Change log", tip: "Who changed what", icon: Database, group: 2 },
  ],
};
const PANEL: Record<Role, string> = { agency: "Agency desk", ngo: "Community desk", city: "City desk" };
const HOME: Record<Role, string> = { agency: "/agency", ngo: "/ngo", city: "/city" };

function Menu({ role, onGo }: { role: Role; onGo?: () => void }) {
  const path = usePathname();
  const { agency, setAgency, orgs, reset, place, setPlace } = useStore();
  const digs = usePlaceDigs();
  const list = useRef<HTMLUListElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const base = useBase();
  const tasks = (r: Role) => digs.filter((d) => isTask(d, turnOf(d, base), r, agency, SAMPLE_TODAY)).length;
  const waiting: Record<string, number> = {
    "/agency": tasks("agency"), "/ngo": tasks("ngo"), "/city/queue": tasks("city"),
    "/agency/clashes": base.pairs.filter((p) => (p.a.org_id === agency || p.b.org_id === agency) && (place === "all" || p.a.city === place)).length,
  };
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (!pill.current) return;
    pill.current.style.opacity = row ? "1" : "0";
    if (row) { pill.current.style.top = `${row.offsetTop}px`; pill.current.style.height = `${row.offsetHeight}px`; }
  }, [path]);

  return (
    <div className="flex h-full w-60 flex-col bg-soft pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] max-lg:w-full">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4"><Logo /><div className="min-w-0 leading-tight"><p className="truncate text-sm font-semibold">Dig Planner</p><p className="text-xs text-muted">{PANEL[role]}</p></div></div>
      <div className="px-3 pt-1"><Select compact label="Which city" placeholder="Choose one" value={place} onChange={(v) => setPlace(v as Place)} choices={[{ value: "all", label: placeName("all"), icon: MapPin }, ...CITY_KEYS.map((c) => ({ value: c, label: CITIES[c].name, icon: MapPin }))]} /></div>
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
        <p className="px-1 text-xs text-muted">See it as another side</p>
        <div role="group" aria-label="See it as another side" className="grid grid-cols-3 gap-1">
          {(Object.keys(HOME) as Role[]).map((r) => {
            const Mark = ROLE_ICON[r];
            return <Tip key={r} text={`Open the ${PANEL[r].toLowerCase()}, ${tasks(r)} waiting`}><Link href={HOME[r]} onClick={onGo} aria-current={r === role ? "true" : undefined} aria-label={PANEL[r]} className="flex h-9 items-center justify-center gap-1.5 rounded-md border bg-surface text-sm tabular-nums transition-colors hover:border-line-strong aria-[current]:border-foreground pointer-coarse:h-11"><Mark size={17} />{tasks(r)}</Link></Tip>;
          })}
        </div>
        {role === "agency" ? (
          <Select compact label="Which agency" placeholder="Choose one" value={agency} onChange={setAgency} choices={orgs.filter((o) => o.type === "agency" && worksIn(orgs, o.id, place)).map((o) => ({ value: o.id, label: o.name, icon: Buildings }))} />
        ) : null}
        <Tip text="Forget your changes on this device" side="right"><button type="button" onClick={() => { reset(); toast.info("Sample data is back", "Your changes on this device are gone."); }} className="flex h-8 items-center gap-2 px-1 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><ArrowCounterClockwise size={16} />Start the sample again</button></Tip>
        <Tip text="Leave this panel and open the public site" side="right"><Link href="/map" className="flex h-8 items-center gap-2 px-1 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><ArrowSquareOut size={16} />Public map</Link></Tip>
      </div>
    </div>
  );
}

export function Shell({ folded: start, children }: { folded: boolean; children: ReactNode }) {
  const path = usePathname();
  const role = path.split("/")[1] as Role;
  const place = useStore((s) => s.place);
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
        <div className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-3 border-b bg-background px-4 pt-[env(safe-area-inset-top)] sm:px-6">
          <Tip text="Fold or open the menu (Ctrl B)" side="bottom"><Button kind="ghost" size="icon" aria-label="Fold or open the menu" onClick={toggle}><SidebarSimple size={19} /></Button></Tip>
          <p className="truncate text-sm font-medium">{title}<span className="text-muted">, {placeName(place)}</span></p>
          <p className="ml-auto truncate rounded-md bg-highlight px-2 py-1 text-xs font-medium">Simulated data<span className="max-sm:hidden">, saved on this device only</span></p>
        </div>
        <main className="mx-auto min-h-svh max-w-7xl px-4 py-7 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
