"use client";
import {
  SignOut, Buildings, Eye, ClipboardText, Database, GitMerge, ListMagnifyingGlass, MapPin, HandWaving, Gauge, Barricade, MapTrifold, PencilLine, Ruler, SidebarSimple, SquaresFour, UsersThree, ChatCircleText, type Icon,
} from "@phosphor-icons/react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { SAMPLE_TODAY, type Role } from "@/lib/sample/data";
import { CITIES, CITY_KEYS, placeName, type Place } from "@/lib/places";
import { refresh, signOut, stopLooking, useBase, usePlaceDigs, useStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { isTask, turnOf } from "@/lib/turn";
import { cn } from "@/lib/utils";

type Entry = { href: string; label: string; tip: string; icon: Icon; group?: number };
const NAV: Record<Role, Entry[]> = {
  agency: [
    { href: "/agency", label: "My digs", tip: "See and change your agency's digs", icon: ListMagnifyingGlass },
    { href: "/agency/clashes", label: "Clashes", tip: "Digs that meet another agency's plan", icon: GitMerge },
    { href: "/agency/digs/new", label: "Plan a dig", tip: "Draw a new dig on the map", icon: PencilLine, group: 1 },
  ],
  city: [
    { href: "/city", label: "Overview", tip: "How all digs are going", icon: SquaresFour },
    { href: "/city/queue", label: "Review queue", tip: "Approve or reject digs", icon: ClipboardText },
    { href: "/city/map", label: "Map over time", tip: "See which roads are open on a day", icon: MapTrifold },
  ],
  admin: [
    { href: "/admin", label: "Overview", tip: "How the whole country is going", icon: SquaresFour },
    { href: "/admin/digs", label: "All digs", tip: "Look into any dig", icon: Barricade },
    { href: "/admin/map", label: "Map over time", tip: "See which roads are open on a day", icon: MapTrifold },
    { href: "/admin/requests", label: "Requests to join", tip: "Let new organisations in", icon: HandWaving, group: 1 },
    { href: "/admin/users", label: "Users", tip: "Who can sign in, and as what", icon: UsersThree, group: 1 },
    { href: "/admin/orgs", label: "Organisations", tip: "Agencies and city offices", icon: Buildings, group: 1 },
    { href: "/admin/rules", label: "Rules", tip: "Numbers used to find clashes", icon: Ruler, group: 2 },
    { href: "/admin/ai", label: "AI suggestions", tip: "What the AI suggested, and what people decided", icon: ChatCircleText, group: 2 },
    { href: "/admin/log", label: "Change log", tip: "Who changed what", icon: Database, group: 3 },
    { href: "/admin/system", label: "System", tip: "What is connected, and what is used up today", icon: Gauge, group: 3 },
  ],
};
const PANEL: Record<Role, string> = { agency: "Agency desk", city: "City desk", admin: "Super admin" };
const HOME: Record<Role, string> = { agency: "/agency", city: "/city", admin: "/admin" };

function Menu({ role, onGo }: { role: Role; onGo?: () => void }) {
  const path = usePathname();
  const { place, setPlace, me } = useStore();
  const digs = usePlaceDigs();
  const list = useRef<HTMLUListElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const base = useBase();
  const tasks = digs.filter((d) => isTask(d, turnOf(d, base), me, SAMPLE_TODAY)).length;
  const waiting: Record<string, number> = {
    "/agency": tasks, "/city/queue": tasks, "/admin/requests": useStore((s) => s.requests).filter((r) => r.status === "waiting").length,
    "/agency/clashes": base.pairs.filter((p) => place === "all" || p.a.city === place).length,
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
    </div>
  );
}

/** The server decides who sees what. This only keeps an empty desk off the screen. */
function Gate({ role, children }: { role: Role; children: ReactNode }) {
  const me = useStore((s) => s.me);
  const source = useStore((s) => s.source);
  const router = useRouter();
  const path = usePathname();
  const out = source === "live" && !me;
  useEffect(() => { if (out) router.replace(`/login?to=${encodeURIComponent(path)}`); }, [out, path, router]);
  if (me?.role === role) return children;
  const box = "grid min-h-[60svh] content-center justify-items-start gap-3";
  if (me) return <div className={box}><h1 className="text-2xl font-semibold">This is the {role === "admin" ? "super admin panel" : PANEL[role].toLowerCase()}</h1><p className="text-muted">You are signed in as {me.name}.</p><div className="flex flex-wrap gap-2"><Button asChild kind="primary"><Link href={HOME[me.role]}>Open my desk</Link></Button><Button asChild><Link href={`/login?to=${encodeURIComponent(path)}`}>Use another account</Link></Button></div></div>;
  if (source === "failed") return <div className={box}><h1 className="text-2xl font-semibold">The server does not answer</h1><p className="text-muted">Nothing is lost. Try it again in a moment.</p><Button kind="primary" onClick={() => void refresh()}>Try again</Button></div>;
  return <div role="status" aria-label="Loading" className="grid animate-pulse gap-4"><div className="h-9 w-56 rounded-md bg-line" /><div className="h-72 rounded-lg bg-soft" /><div className="h-48 rounded-lg bg-soft" /></div>;
}

/** Stays in view while the super admin looks as somebody else, so nobody forgets it. */
function Looking() {
  const viewing = useStore((s) => s.viewing);
  const router = useRouter();
  if (!viewing) return null;
  return (
    <div role="status" className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-primary px-4 py-2 text-sm text-on-primary sm:px-6">
      <Eye size={18} className="shrink-0" /><p className="mr-auto text-balance">You see what {viewing.name} sees. Nothing can be changed.</p>
      <Button size="sm" className="text-foreground" onClick={async () => { await stopLooking(); router.push("/admin/users"); }}>Stop looking</Button>
    </div>
  );
}

export function Shell({ folded: start, children }: { folded: boolean; children: ReactNode }) {
  const path = usePathname();
  const role = path.split("/")[1] as Role;
  const place = useStore((s) => s.place);
  const signedIn = useStore((s) => Boolean(s.me));
  const router = useRouter();
  const leave = async () => {
    try { await signOut(); router.push("/login"); toast.info("You are signed out"); } catch (e) { toast.error("Still signed in", (e as Error).message); }
  };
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
          <p className="ml-auto truncate rounded-md bg-highlight px-2 py-1 text-xs font-medium">Simulated data</p>
          {signedIn ? <Tip text="Sign out" side="bottom"><Button kind="ghost" size="icon" aria-label="Sign out" onClick={() => void leave()}><SignOut size={19} /></Button></Tip> : null}
        </div>
        <Looking />
        <main className="mx-auto min-h-svh max-w-7xl px-4 py-7 sm:px-6"><Gate role={role}>{children}</Gate></main>
      </div>
    </div>
  );
}
