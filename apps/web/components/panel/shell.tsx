"use client";
import { Bell, CheckCircle, DotsThree, Eye, MagnifyingGlass, SidebarSimple, SignOut, UserCircle } from "@phosphor-icons/react";
import { Dialog, Popover } from "radix-ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { PURPOSE_ICON, StatusMark } from "@/components/marks";
import { Ask } from "@/components/ui/ask";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Tip } from "@/components/ui/tooltip";
import { CITIES, type Place } from "@/lib/places";
import { placeChoices } from "@/components/ui/place-choices";
import type { Role } from "@/lib/sample/data";
import { orgName, refresh, signOut, stopLooking, usePlaceRoadworks, useStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn, shortName } from "@/lib/utils";
import { eventIcon, LIST, statOf, useEvents, when } from "./desk";
import { HOME, isHere, NAV, PANEL, useWaiting } from "./nav";
import { List, ListRow } from "./parts";
import { Sidebar } from "./sidebar";

const round = "relative grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 max-md:bg-surface hover:bg-soft data-[state=open]:bg-soft md:size-9 md:rounded-lg md:pointer-coarse:size-11";

const Badge = ({ n, className }: { n?: number; className?: string }) => (n ? <span className={cn("absolute -top-1 -right-1 h-5 min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 font-semibold text-on-brand tabular-nums ring-2 ring-page", className)}>{n > 99 ? "99+" : n}</span> : null);

/** On a phone the pages stand at the bottom, where the thumb is. */
function Tabs({ role }: { role: Role }) {
  const path = usePathname();
  const waiting = useWaiting();
  const [more, setMore] = useState(false);
  const all = NAV[role];
  const [first, rest] = all.length > 5 ? [all.slice(0, 4), all.slice(4)] : [all, []];
  const look = "flex min-w-0 flex-1 flex-col items-center gap-0.5 text-xs leading-4 font-medium";
  const mark = (on: boolean) => cn("relative grid h-9 w-11 place-items-center rounded-[1.125rem] transition-colors duration-200", on && "bg-primary text-on-primary");
  const inMore = rest.some((e) => isHere(path, e.href));
  return (
    <>
      <nav aria-label="Pages" className="tabbar fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex rounded-[2.125rem] bg-surface p-1.5 shadow-float md:hidden">
        {first.map((e) => { const here = isHere(path, e.href); return <Link key={e.href} href={e.href} aria-current={here ? "page" : undefined} className={look}><span className={mark(here)}><e.icon size={20} /><Badge n={waiting[e.href]} className="-top-0.5 right-0 ring-surface" /></span><span className="max-w-full truncate pb-1">{e.short ?? e.label}</span></Link>; })}
        {rest.length ? <button type="button" onClick={() => setMore(true)} className={look}><span className={mark(inMore)}><DotsThree size={22} weight="bold" /></span><span className="pb-1">More</span></button> : null}
      </nav>
      <Sheet desk open={more} onClose={() => setMore(false)} title="More" description={PANEL[role]} closeLabel="Close the menu">
        <List>{rest.map((e) => <li key={e.href} onClick={() => setMore(false)}><ListRow icon={e.icon} title={e.label} line={e.tip} href={e.href} /></li>)}</List>
      </Sheet>
    </>
  );
}

const Pop = ({ children, label, className = "w-85" }: { children: ReactNode; label: string; className?: string }) => (
  <Popover.Portal><Popover.Content aria-label={label} align="end" sideOffset={8} collisionPadding={16} className={cn("desk grow scroll-thin z-60 max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-2rem)] origin-(--radix-popover-content-transform-origin) overflow-y-auto rounded-[1.25rem] bg-surface p-3 shadow-float outline-none", className)}>{children}</Popover.Content></Popover.Portal>
);

/** What somebody has cleared stays cleared on this device, for each account on its own. */
function useCleared() {
  const id = useStore((s) => s.me?.id);
  const [turn, setTurn] = useState(0);
  const cleared = useMemo(() => { void turn; try { return new Set<string>(id ? JSON.parse(localStorage.getItem(`cleared:${id}`) ?? "[]") : []); } catch { return new Set<string>(); } }, [id, turn]);
  const clear = (ids: string[]) => { try { localStorage.setItem(`cleared:${id}`, JSON.stringify([...cleared, ...ids].slice(-3000))); } catch { /* Without storage they come back after a reload. */ } setTurn((t) => t + 1); };
  return { cleared, clear };
}

function News({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const { cleared, clear } = useCleared();
  const events = useEvents(role).filter((e) => !cleared.has(e.id));
  const roadworks = usePlaceRoadworks();
  const n = events.length;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tip text="What is new" side="bottom"><Popover.Trigger aria-label={n ? `What is new, ${n} not cleared` : "What is new"} className={round}><Bell size={20} /><Badge n={n} className="top-0 right-0 ring-surface md:-top-0.5 md:-right-1 md:h-4 md:min-w-4 md:px-1 md:text-[0.625rem] md:leading-4" /></Popover.Trigger></Tip>
      <Pop label="What is new">
        <div className="flex min-h-11 items-center justify-between gap-3 pr-1 pl-2"><p className="text-[1.0625rem] font-semibold">What is new</p>{n ? <button type="button" onClick={() => clear(events.map((e) => e.id))} className="h-9 rounded-lg px-2.5 text-sm font-medium text-primary-hover transition-colors duration-150 hover:bg-soft pointer-coarse:h-11">Clear all</button> : null}</div>
        {n ? <ul>{events.slice(0, 6).map((e) => <li key={e.id} onClick={() => { clear([e.id]); setOpen(false); }}><ListRow wrap icon={eventIcon(e.what)} title={e.what} line={`${e.entity}, ${when(e.at)}`} end={<span />} href={roadworks.some((d) => d.id === e.roadwork_id) ? `${LIST[role]}?roadwork=${e.roadwork_id}` : role === "admin" ? "/admin/log" : HOME[role]} /></li>)}</ul>
          : <p className="flex animate-[fade-in_0.3s_var(--ease-out)] items-center gap-2 px-2 pt-1 pb-3 text-muted"><CheckCircle size={18} />Nothing new.</p>}
        {n > 6 ? <p className="px-2 pt-1 pb-1 text-sm text-muted">And {n - 6} older ones.</p> : null}
      </Pop>
    </Popover.Root>
  );
}

function Account({ onLeave }: { onLeave: () => void }) {
  const me = useStore((s) => s.me);
  const [open, setOpen] = useState(false);
  if (!me) return null;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={`Your account, ${shortName(me.name)}`} className="grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 max-md:bg-surface hover:bg-soft data-[state=open]:bg-soft md:size-9 md:pointer-coarse:size-11">
        <Avatar name={me.name} picture={me.picture} className="size-9 bg-primary text-on-primary md:size-8 md:text-xs" />
      </Popover.Trigger>
      <Pop label="Your account" className="w-60 rounded-2xl p-1.5">
        <div className="border-b px-3 pt-2 pb-3"><p className="truncate font-semibold">{shortName(me.name)}</p><p className="truncate text-sm text-muted">{me.email}</p></div>
        <Link href={`${HOME[me.role]}/profile`} onClick={() => setOpen(false)} className="mt-1.5 flex h-10 w-full items-center gap-2.5 rounded-[0.625rem] px-3 text-[0.9375rem] font-medium transition-colors duration-150 hover:bg-soft pointer-coarse:h-11"><UserCircle size={18} />Your profile</Link>
        <button type="button" onClick={() => { setOpen(false); onLeave(); }} className="flex h-10 w-full items-center gap-2.5 rounded-[0.625rem] px-3 text-left text-[0.9375rem] font-medium text-late transition-colors duration-150 hover:bg-bad pointer-coarse:h-11"><SignOut size={18} />Sign out</button>
      </Pop>
    </Popover.Root>
  );
}

/** Ctrl K, type, Enter. It is simply there, without an entrance. */
function Finder({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const router = useRouter();
  const { agency, orgs } = useStore();
  const roadworks = usePlaceRoadworks();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setText(""); setAt(0); setOpen((o) => !o); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    const pages = NAV[role].filter((e) => !q || e.label.toLowerCase().includes(q)).slice(0, q ? 3 : 10).map((e) => ({ href: e.href, icon: e.icon, title: e.label, line: e.tip, end: undefined as ReactNode }));
    const own = roadworks.filter((d) => (role === "agency" ? d.org_id === agency : role === "admin" || d.status !== "draft"));
    return [...pages, ...(q ? own.filter((d) => `${d.title} ${d.road} ${orgName(orgs, d.org_id)} ${CITIES[d.city].name}`.toLowerCase().includes(q)).slice(0, 7).map((d) => ({ href: `${LIST[role]}?roadwork=${d.id}`, icon: PURPOSE_ICON[d.purpose], title: d.title, line: `${d.road}, ${orgName(orgs, d.org_id)}`, end: <StatusMark stat={statOf(d)} /> as ReactNode })) : [])];
  }, [text, role, roadworks, agency, orgs]);
  const go = (href?: string) => { if (href) { setOpen(false); router.push(href); } };
  return (
    <>
      <Tip text="Find a roadwork or a page (Ctrl K)" side="bottom"><button type="button" aria-label="Find a roadwork or a page" onClick={() => { setText(""); setAt(0); setOpen(true); }} className={round}><MagnifyingGlass size={20} /></button></Tip>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
          <Dialog.Content aria-describedby={undefined} className="desk fixed inset-x-4 top-[12svh] z-50 mx-auto flex max-h-[70svh] max-w-130 flex-col rounded-[1.5rem] bg-surface p-4 shadow-float outline-none">
            <Dialog.Title className="sr-only">Find a roadwork or a page</Dialog.Title>
            <div className="relative"><MagnifyingGlass size={18} aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
              <input type="search" autoFocus aria-label="Find a roadwork or a page" placeholder="Road, roadwork or agency" value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} className="h-12 w-full rounded-full bg-soft pr-4 pl-11 text-base placeholder:text-muted"
                onKeyDown={(e) => { if (e.key === "Enter") go(found[at]?.href); const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (step && found.length) { e.preventDefault(); setAt((i) => (i + step + found.length) % found.length); } }} /></div>
            <ul className="scroll-thin mt-3 h-90 min-h-0 overflow-y-auto">{found.length ? found.map((f, i) => <li key={f.href} onClick={() => setOpen(false)} onPointerMove={() => setAt(i)} className={cn("rounded-2xl", i === at && "bg-soft")}><ListRow {...f} /></li>) : <li className="py-12 text-center text-muted">Nothing found. Try the name of a road.</li>}</ul>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/** True while somebody signs out or stops looking, so the gate below does not send them somewhere else at the same moment. */
let leaving = false;

/** The server decides who sees what. This only keeps an empty desk off the screen. */
function Gate({ role, children }: { role: Role; children: ReactNode }) {
  const me = useStore((s) => s.me);
  const source = useStore((s) => s.source);
  const router = useRouter();
  const path = usePathname();
  const out = source === "live" && !me;
  useEffect(() => { leaving = false; }, [path]);
  // Nobody signed in goes to the sign-in page. Somebody from another desk goes to their own one.
  const other = me && me.role !== role ? HOME[me.role] : null;
  useEffect(() => { if (leaving) return; if (out) router.replace(`/login?to=${encodeURIComponent(path)}`); else if (other) router.replace(other); }, [out, other, path, router]);
  if (me?.role === role) return children;
  const box = "grid min-h-[60svh] content-center justify-items-start gap-3";
  if (source === "failed") return <div className={box}><h1 className="text-3xl font-semibold">The server does not answer</h1><p className="text-muted">Nothing is lost. Try it again in a moment.</p><Button kind="primary" className="mt-2" onClick={() => void refresh()}>Try again</Button></div>;
  return <div role="status" aria-label="Loading" className="grid animate-pulse gap-4"><div className="h-11 w-64 rounded-xl bg-line" /><div className="mt-3 h-80 rounded-[1.5rem] bg-surface" /><div className="h-64 rounded-[1.5rem] bg-surface" /></div>;
}

/** Stays in view while the super admin looks as somebody else, so nobody forgets it. */
function Looking() {
  const viewing = useStore((s) => s.viewing);
  const router = useRouter();
  if (!viewing) return null;
  return (
    <div role="status" className="sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-20 mb-4 md:top-17 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[1.75rem] bg-primary py-2 pr-2 pl-5 font-medium text-on-primary">
      <Eye size={20} className="shrink-0" /><p className="mr-auto text-balance">You see what {viewing.name} sees. Nothing can be changed.</p>
      <Button size="sm" kind="primary" onClick={async () => { leaving = true; await stopLooking(); router.push("/admin/users"); }}>Stop looking</Button>
    </div>
  );
}

const PLACES = placeChoices();

export function Shell({ folded: start, children }: { folded: boolean; children: ReactNode }) {
  const role = usePathname().split("/")[1] as Role;
  const place = useStore((s) => s.place);
  const setPlace = useStore((s) => s.setPlace);
  const router = useRouter();
  const leave = useCallback(async () => {
    leaving = true;
    try { await signOut(); router.replace("/login"); toast.info("You are signed out"); } catch (e) { leaving = false; toast.error("Still signed in", (e as Error).message); }
  }, [router]);
  const [asking, setAsking] = useState(false);
  const [folded, setFolded] = useState(start);
  const [sheet, setSheet] = useState(false);
  const toggle = useCallback(() => {
    if (!matchMedia("(width >= 64rem)").matches) return setSheet((v) => !v);
    setFolded((f) => { document.cookie = `folded=${f ? 0 : 1};path=/;max-age=31536000;samesite=lax`; return !f; });
  }, []);
  useEffect(() => { const wide = matchMedia("(width >= 64rem)"), shut = () => setSheet(false); wide.addEventListener("change", shut); return () => wide.removeEventListener("change", shut); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") { e.preventDefault(); toggle(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [toggle]);

  return (
    <div className="desk min-h-svh bg-page">
      <div className="flex">
        <Sidebar role={role} folded={folded} sheet={sheet} onSheet={setSheet} onLeave={() => setAsking(true)} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] md:sticky md:top-0 md:z-30 md:h-14 md:gap-1.5 md:border-b md:bg-surface md:px-5 md:pt-0">
            <Tip text="Show or fold the menu (Ctrl B)" side="bottom"><button type="button" aria-label="Show or fold the menu" aria-expanded={!folded} onClick={toggle} className={cn(round, "-ml-2 text-muted hover:text-foreground max-md:hidden")}><SidebarSimple size={20} /></button></Tip>
            <Select compact label="Which division or district" placeholder="Choose one" value={place} onChange={(v) => setPlace(v as Place)} choices={PLACES} className="w-auto max-w-54 min-w-0 max-md:desk:bg-surface max-sm:flex-1 md:desk:h-9 md:desk:rounded-lg md:desk:bg-transparent md:desk:px-2.5 md:desk:hover:bg-soft md:desk:pointer-coarse:h-11" />
            <p className="ml-1 text-sm whitespace-nowrap text-muted max-lg:hidden">Simulated data</p>
            <div className="ml-auto flex items-center gap-2 md:gap-1"><Finder role={role} /><News role={role} /><Account onLeave={() => setAsking(true)} /></div>
          </div>
          <div className="mx-auto max-w-[96rem] px-4 pt-5 pb-28 md:px-7 md:pt-7 md:pb-12">
            <Looking />
            <main className="min-h-svh"><Gate role={role}>{children}</Gate></main>
            <p className="mt-6 text-center text-sm text-muted lg:hidden">Everything here is simulated data.</p>
          </div>
        </div>
      </div>
      <Tabs role={role} />
      <Ask danger open={asking} title="Sign out?" text="You go back to the sign-in page. Your roadworks stay saved." yes="Yes, sign out" no="No, stay" busy="Signing out" onNo={() => setAsking(false)} onYes={leave} />
    </div>
  );
}
