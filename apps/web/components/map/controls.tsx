"use client";
import { ArrowsIn, ArrowsOut, CornersOut, GlobeHemisphereEast, Minus, NavigationArrow, Plus, type Icon } from "@phosphor-icons/react";
import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { shift, type Pad } from "./live-layers";

/** Starts fast and ends slow, like everything else on the page. */
export const settle = (t: number) => 1 - (1 - t) ** 4;
/** For long ways: a soft start and a soft stop. */
export const travel = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

const PLACE: Record<number, string> = {
  1: "Your browser blocks the location. Press the icon beside the address and allow it.",
  2: "Your device could not find where you are.",
  3: "Finding you took too long. Try it again.",
};

type Props = {
  map: RefObject<MapLibre | null>; frame: RefObject<HTMLDivElement | null>; ready: boolean;
  /** Small maps only zoom. The live map can do everything. */
  full?: boolean;
  /** The live map has one round bar of buttons, and zooms around the middle of what is not covered. */
  pad?: () => Pad; onHome: () => void; onFound: (at: [number, number]) => void; className?: string;
};

export function MapControls({ map, frame, ready, full, pad, onHome, onFound, className }: Props) {
  const [zoom, setZoom] = useState({ in: true, out: true });
  const [wide, setWide] = useState(false);
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState("");
  const goal = useRef<number | null>(null);
  // The tabs and the details beside the map come along into full screen.
  const whole = () => frame.current?.closest<HTMLElement>("[data-map-frame]") ?? frame.current;

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const read = () => {
      const [a, b] = [m.getZoom() < m.getMaxZoom() - 0.05, m.getZoom() > m.getMinZoom() + 0.05];
      setZoom((z) => (z.in === a && z.out === b ? z : { in: a, out: b }));
    };
    const rest = () => { goal.current = null; read(); };
    m.on("zoom", read);
    m.on("moveend", rest);
    return () => { m.off("zoom", read); m.off("moveend", rest); };
  }, [map, ready]);
  useEffect(() => {
    const change = () => setWide(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  /** Pressing again while it still moves adds to the goal, so three quick presses are three steps. */
  const step = (by: number) => {
    const m = map.current;
    if (!m) return;
    const to = Math.max(m.getMinZoom(), Math.min(m.getMaxZoom(), (goal.current ?? m.getZoom()) + by));
    const { clientWidth: w, clientHeight: h } = m.getContainer(), [x, y] = pad ? shift(pad()) : [0, 0];
    m.easeTo({ zoom: to, duration: 500, easing: settle, ...(pad ? { around: m.unproject([w / 2 + x, h / 2 + y]) } : {}) });
    goal.current = to;
  };
  const find = () => {
    if (!navigator.geolocation) return setProblem(PLACE[2]!);
    setProblem("");
    setFinding(true);
    const ask = (exact: boolean) => navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFinding(false);
        const [lng, lat] = [coords.longitude, coords.latitude];
        if (lng < 88 || lng > 92.8 || lat < 20.5 || lat > 26.7) return setProblem("You are outside Bangladesh, so this map has nothing near you.");
        onFound([lng, lat]);
      },
      (e) => {
        if (exact && e.code !== 1) return ask(false);
        setFinding(false);
        setProblem(PLACE[e.code] ?? PLACE[2]!);
      },
      { enableHighAccuracy: exact, timeout: 8000, maximumAge: 60_000 },
    );
    ask(true);
  };
  const spread = () => { void (wide ? document.exitFullscreen() : whole()?.requestFullscreen()); };

  const button = (Mark: Icon, label: string, press: () => void, off = false, busy = false) => (
    <Tip text={label} side="left"><button type="button" aria-label={label} aria-disabled={off} onClick={() => { if (!off) press(); }}
      className={cn("grid size-11 place-items-center transition-colors duration-150 hover:bg-soft active:bg-line", off && "text-muted/50 hover:bg-transparent")}><Mark size={20} weight="bold" className={cn(busy && "animate-pulse")} /></button></Tip>
  );
  const group = "grid divide-y overflow-hidden rounded-lg border bg-surface shadow-float";
  const trouble = problem ? <button type="button" onClick={() => setProblem("")} className="absolute right-13 bottom-0 w-56 rounded-lg border bg-surface p-3 text-left text-sm text-balance shadow-float"><span role="alert">{problem}</span></button> : null;
  if (pad) return (
    <div className={cn("absolute z-10", className)}>
      <div className="grid overflow-hidden rounded-full border bg-surface shadow-float">
        {button(Plus, "Zoom in", () => step(1), !zoom.in)}{button(Minus, "Zoom out", () => step(-1), !zoom.out)}
        {button(CornersOut, "Show the whole area again", onHome)}
        {button(NavigationArrow, finding ? "Looking for you" : "Go to where I am", find, false, finding)}
      </div>
      {trouble}
    </div>
  );
  return (
    <div className={cn("absolute right-3 bottom-9 z-10 grid justify-items-end gap-2", className)}>
      {full ? <div className={group}>
        {button(NavigationArrow, finding ? "Looking for you" : "Go to where I am", find, false, finding)}
        {button(GlobeHemisphereEast, "Show the whole area again", onHome)}
        {ready && document.fullscreenEnabled ? button(wide ? ArrowsIn : ArrowsOut, wide ? "Leave full screen" : "Fill the screen", spread) : null}
      </div> : null}
      <div className={group}>{button(Plus, "Zoom in", () => step(1), !zoom.in)}{button(Minus, "Zoom out", () => step(-1), !zoom.out)}</div>
      {trouble}
    </div>
  );
}
