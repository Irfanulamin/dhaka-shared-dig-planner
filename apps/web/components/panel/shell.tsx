"use client";
import {
  ArrowCounterClockwise, SignOut, Buildings, ClipboardText, Database, GitMerge, HandHeart, ListMagnifyingGlass, MapPin, MapTrifold, PencilLine, Ruler, SidebarSimple, SquaresFour, UsersThree, ChatCircleText, ArrowSquareOut, type Icon,
} from "@phosphor-icons/react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { SAMPLE_TODAY, type Me, type Role } from "@/lib/sample/data";
import { CITIES, CITY_KEYS, placeName, type City, type Place } from "@/lib/places";
import { act, refresh, signIn, signOut, useBase, usePlaceDigs, useStore } from "@/lib/store";
import { agencyLogin, cityLogin, DEMO } from "@/lib/demo";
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

/** Signs in as another sample account and opens its desk. */
function useSwitch() {
  const router = useRouter();
  return async (work: () => Promise<Me>) => {
    try {
      const me = await work();
      toast.success("You are signed in", `${me.name}, ${me.org}`);
      router.push(HOME[me.role]);
    } catch (e) { toast.error("Not signed in", (e as Error).message); }
  };
}

function Menu({ role, onGo }: { role: Role; onGo?: () => void }) {
  const path = usePathname();
  const { orgs, place, setPlace, me } = useStore();
  const router = useRouter();
  const go = useSwitch();
  const digs = usePlaceDigs();
  const list = useRef<HTMLUListElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const base = useBase();
  const tasks = digs.filter((d) => isTask(d, turnOf(d, base), me, SAMPLE_TODAY)).length;
  const waiting: Record<string, number> = {
    "/agency": tasks, "/ngo": tasks, "/city/queue": tasks,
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
      <div className="grid shrink-0 gap-2 border-t p-3">
        <div className="min-w-0 px-1 text-sm leading-tight"><p className="truncate font-medium">{me?.name}</p><p className="truncate text-xs text-muted">{me?.org}</p></div>
        <div role="group" aria-label="Try another sample account" className="grid grid-cols-3 gap-1">
          {(Object.keys(HOME) as Role[]).map((r) => {
            const Mark = ROLE_ICON[r];
            return <Tip key={r} text={`Try the ${PANEL[r].toLowerCase()} with a sample account`}><button type="button" aria-label={PANEL[r]} aria-pressed={r === role} onClick={() => { onGo?.(); if (r !== role) void go(() => signIn(DEMO[r])); }} className="flex h-9 items-center justify-center rounded-md border bg-surface transition-colors hover:border-line-strong aria-pressed:border-foreground pointer-coarse:h-11"><Mark size={18} /></button></Tip>;
          })}
        </div>
        {role === "agency" && me ? (
          <Select compact label="Try another sample agency" placeholder="Choose one" value={me.org_id} onChange={(v) => void go(() => signIn(agencyLogin(v)))} choices={orgs.filter((o) => o.type === "agency").map((o) => ({ value: o.id, label: o.name, icon: Buildings }))} />
        ) : role === "city" && me ? (
          <Select compact label="Try another sample city office" placeholder="Choose one" value={me.cities[0] ?? ""} onChange={(v) => void go(() => signIn(cityLogin(v as City)))} choices={CITY_KEYS.map((c) => ({ value: c, label: `${CITIES[c].name} office`, icon: Buildings }))} />
        ) : null}
        {role === "city" ? <Tip text="Undo every change that anybody made" side="right"><button type="button" onClick={async () => { if (await act.reset()) toast.info("Sample data is back", "All changes are gone, for everybody."); }} className="flex h-8 items-center gap-2 px-1 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><ArrowCounterClockwise size={16} />Start the sample again</button></Tip> : null}
        <Tip text="Open the public site" side="right"><Link href="/map" className="flex h-8 items-center gap-2 px-1 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><ArrowSquareOut size={16} />Live map</Link></Tip>
        <Tip text="Leave this account" side="right"><button type="button" onClick={async () => { try { await signOut(); router.push("/"); toast.info("You are signed out"); } catch (e) { toast.error("Still signed in", (e as Error).message); } }} className="flex h-8 items-center gap-2 px-1 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:h-11"><SignOut size={16} />Sign out</button></Tip>
      </div>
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
  if (me) return <div className={box}><h1 className="text-2xl font-semibold">This is the {PANEL[role].toLowerCase()}</h1><p className="text-muted">You are signed in as {me.name}.</p><div className="flex flex-wrap gap-2"><Button asChild kind="primary"><Link href={HOME[me.role]}>Open my desk</Link></Button><Button asChild><Link href={`/login?to=${encodeURIComponent(path)}`}>Use another account</Link></Button></div></div>;
  if (source === "failed") return <div className={box}><h1 className="text-2xl font-semibold">The server does not answer</h1><p className="text-muted">Nothing is lost. Try it again in a moment.</p><Button kind="primary" onClick={() => void refresh()}>Try again</Button></div>;
  return <div role="status" aria-label="Loading" className="grid animate-pulse gap-4"><div className="h-9 w-56 rounded-md bg-line" /><div className="h-72 rounded-lg bg-soft" /><div className="h-48 rounded-lg bg-soft" /></div>;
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
          <p className="ml-auto truncate rounded-md bg-highlight px-2 py-1 text-xs font-medium">Simulated data</p>
        </div>
        <main className="mx-auto min-h-svh max-w-7xl px-4 py-7 sm:px-6"><Gate role={role}>{children}</Gate></main>
      </div>
    </div>
  );
}
