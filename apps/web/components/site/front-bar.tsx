"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { loadAtlas } from "@/lib/atlas";
import "./front-bar.css";

type Props = { links: readonly (readonly [string, string])[]; path: string; door: string; name: string };

/** Pointing at "Live map" already loads what the map needs, so it is there when the page opens. */
const warmMap = () => { void import("@/components/ui/map").catch(() => {}); void loadAtlas().catch(() => {}); };

/** The bar of every public page: the logo, a pill with the pages, and the way in. It floats over the page. */
export function FrontBar({ links, path, door, name }: Props) {
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // Two borders, so the bar does not flicker when the page rests right on one.
    const look = () => setMoved((was) => scrollY > (was ? 12 : 24));
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); menu.current?.focus(); } };
    const away = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); };
  }, [open]);
  /** One white pill glides to the link under the pointer, and rests on the open page. It appears in place, and only then it moves. */
  const glideTo = (to: HTMLElement | null) => {
    const el = glide.current!, link = to ?? el.parentElement!.querySelector<HTMLElement>("[aria-current]");
    el.toggleAttribute("data-move", el.hasAttribute("data-show"));
    if (link) { el.style.transform = `translateX(${link.offsetLeft}px)`; el.style.width = `${link.offsetWidth}px`; }
    el.toggleAttribute("data-show", Boolean(link));
  };

  // Again when the font arrives or the window changes.
  useEffect(() => {
    const watch = new ResizeObserver(() => glideTo(null));
    watch.observe(glide.current!.parentElement!);
    glideTo(null);
    return () => watch.disconnect();
  }, [path]);

  return (
    <header ref={bar} className="front" data-open={open || undefined} data-moved={moved || undefined}>
      <Link href="/" className="home" aria-label="Oligoli home"><Logo /></Link>
      <nav id="front-nav" aria-label="Main" onPointerLeave={() => glideTo(null)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) glideTo(null); }}>
        <span ref={glide} className="glide" />
        {links.map(([href, label], i) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} style={{ "--n": i } as React.CSSProperties} onClick={() => setOpen(false)} onFocus={(e) => glideTo(e.currentTarget)} onPointerEnter={(e) => { if (href === "/map") warmMap(); if (e.pointerType === "mouse") glideTo(e.currentTarget); }}>
            {href === "/map" ? <svg className="live" viewBox="0 0 256 256" aria-hidden><path d="M168,128a40,40,0,1,1-40-40A40,40,0,0,1,168,128Z" /><path d="M208,128a79.74,79.74,0,0,0-20.37-53.33,8,8,0,1,0-11.92,10.67,64,64,0,0,1,0,85.33,8,8,0,0,0,11.92,10.67A79.79,79.79,0,0,0,208,128ZM80.29,85.34A8,8,0,1,0,68.37,74.67a79.94,79.94,0,0,0,0,106.67,8,8,0,0,0,11.92-10.67,63.95,63.95,0,0,1,0-85.33Z" /><path d="M238.57,81.34A119.48,119.48,0,0,0,213.71,44a8,8,0,1,0-11.42,11.2,103.9,103.9,0,0,1,0,145.56A8,8,0,1,0,213.71,212,120.12,120.12,0,0,0,238.57,81.29ZM32.17,168.48A103.9,103.9,0,0,1,53.71,55.22,8,8,0,1,0,42.29,44a119.87,119.87,0,0,0,0,168,8,8,0,1,0,11.42-11.2A103.61,103.61,0,0,1,32.17,168.48Z" /></svg> : null}{label}
          </Link>
        ))}
        <Link className="in" href={door} style={{ "--n": links.length } as React.CSSProperties} onClick={() => setOpen(false)}>{name}</Link>
      </nav>
      <Link className="door" href={door}>{name}</Link>
      <button ref={menu} type="button" className="menu" aria-expanded={open} aria-controls="front-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}><i /><i /></button>
    </header>
  );
}
