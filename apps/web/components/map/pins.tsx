"use client";
import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { mx, my } from "@/lib/atlas";
import { TONE_ICON, TONE_TEXT } from "@/components/marks";
import type { Line, Point } from "@/lib/core/types";
import { TONE_LABEL } from "@/lib/labels";
import { CITIES, DIVISIONS, viewOf, wholeOf, type City } from "@/lib/places";
import type { Tone } from "@/lib/store";
import { cn } from "@/lib/utils";
import { back, DISTRICT, DIVISION, middleOf, SMALL, type Pad } from "./live-layers";

type PinRoadwork = { id: string; line: Line; tone: Tone; road?: string; city?: City; /** The logo of whoever does the work. */ logo?: string | null };
type Placed = PinRoadwork & { at: Point };
/** `x` and `y` are its place on the whole map, between 0 and 1. They do not change while the map moves. */
type Group = { roadworks: Placed[]; x: number; y: number; /** A whole division or district, with its name below the number. */ name?: string; /** What to show when it is pressed. */ area?: Line };
type Props = {
  map: MapLibre;
  roadworks: PinRoadwork[];
  active?: string | null;
  chosen?: { id: string; line: Line; details: ReactNode; /** Roadworks in the same cut have the same one, so the box stays when I go from one to the other. */ place?: string };
  pad: () => Pad;
  onPick: (id: string, all: string[]) => void;
  /** A pin with several roadworks was pressed, and there is still room to come closer. */
  onNear: (lines: Line[], area?: boolean) => void;
  /** The mouse stands on a pin of one roadwork, or left it. */
  onHover: (id: string | null) => void;
  /** The one that was pressed. It keeps its ring while the mouse looks at another one. */
  kept?: string;
};
/** Two pins closer than this become one pin with a number. */
const NEAR = 46;
/** From this zoom on coming closer does not part them any more. */
const CLOSEST = 14.5;

const idsOf = (g: Group) => (g.name ?? "") + g.roadworks.map((d) => d.id + d.tone).join();
/** Joins the roadworks for one step of the zoom. Moving the map never changes the result. */
function join(roadworks: Placed[], zoom: number): Group[] {
  const near = NEAR / (512 * 2 ** zoom), groups: Group[] = [];
  const whole = new Set(roadworks.map((d) => d.city && CITIES[d.city].division));
  // Far away one number stands for a division, closer one for a district. When only one division is asked for, its districts show at once.
  if (zoom <= DISTRICT && roadworks.every((d) => d.city)) {
    const far = zoom <= DIVISION && whole.size > 1, sets = new Map<string, Placed[]>();
    for (const d of roadworks) { const key = far ? CITIES[d.city!].division : d.city!; sets.set(key, [...(sets.get(key) ?? []), d]); }
    for (const own of [...sets.values()].sort((a, b) => b.length - a.length)) {
      const city = own[0]!.city!, { division } = CITIES[city], at = far ? DIVISIONS[division].at : CITIES[city].center, x = mx(at[0]), y = my(at[1]);
      // Two towns side by side, such as Dhaka and Narayanganj, are one pin until there is room for both.
      const beside = far ? undefined : groups.find((o) => Math.hypot(o.x - x, o.y - y) < near * 1.15);
      if (beside) { beside.roadworks.push(...own); beside.area = undefined; }
      else groups.push({ roadworks: [...own], x, y, name: far ? DIVISIONS[division].name : CITIES[city].name, area: far ? viewOf(wholeOf(division)) : undefined });
    }
    return groups;
  }
  for (const d of roadworks) {
    const [x, y] = [mx(d.at[0]), my(d.at[1])];
    const g = groups.find((o) => Math.hypot(o.x - x, o.y - y) < near);
    if (!g) { groups.push({ roadworks: [d], x, y }); continue; }
    g.roadworks.push(d);
    g.x += (x - g.x) / g.roadworks.length;
    g.y += (y - g.y) / g.roadworks.length;
  }
  return groups;
}

/** Round pins that join when they come close, and the details beside the chosen one. They follow the map without drawing the page again. */
export function MapPins({ map, roadworks, active, chosen, kept, pad, onPick, onNear, onHover }: Props) {
  const onScreen = (g: Group) => map.project([g.x * 360 - 180, back(g.y)]);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement | null>(null);
  const press = useRef([0, 0]);
  const placed = useMemo<Placed[]>(() => roadworks.filter((d) => d.line.length).map((d) => ({ ...d, at: middleOf(d.line) })), [roadworks]);

  // The details stay for a moment after closing, so they can fade out.
  const [last, setLast] = useState(chosen);
  useEffect(() => {
    if (chosen) return setLast(chosen);
    const wait = setTimeout(() => setLast(undefined), 120);
    return () => clearTimeout(wait);
  }, [chosen]);
  const shown = chosen ?? last;

  // Inside the map's own box, so the wheel and a drag that start on a pin still move the map.
  useEffect(() => {
    const el = document.createElement("div");
    el.className = "absolute top-0 left-0 z-1";
    map.getCanvasContainer().append(el);
    setLayer(el);
    return () => el.remove();
  }, [map]);

  const step = useRef<{ zoom: number; roadworks: Placed[]; groups: Group[] }>({ zoom: -9, roadworks: [], groups: [] });
  const from = useRef(new Map<string, { x: number; y: number }>());
  const size = useRef([288, 280]);
  const follow = () => {
    const { clientWidth: w, clientHeight: h } = map.getContainer(), zoom = map.getZoom(), now = step.current;
    // The groups are worked out again only after half a step of zoom, so a small move back and forth never flips them.
    if (now.roadworks !== placed || Math.abs(zoom - now.zoom) > 0.35) {
      const next = join(placed, Math.round(zoom * 2) / 2), old = now.groups;
      step.current = { zoom: Math.round(zoom * 2) / 2, roadworks: placed, groups: next };
      if (next.map(idsOf).join("|") !== old.map(idsOf).join("|")) {
        // Where every roadwork stands now, so a new pin can glide out of the old one.
        const map0 = map.getContainer().getBoundingClientRect();
        from.current = new Map(old.flatMap((g, n) => {
          const r = list.current?.children[n]?.querySelector("[data-dot]")?.getBoundingClientRect();
          return r ? g.roadworks.map((d) => [d.id, { x: r.x + r.width / 2 - map0.x, y: r.y + r.height / 2 - map0.y }] as const) : [];
        }));
        setGroups(next);
      }
    }
    groups.forEach((g, i) => { const el = list.current?.children[i] as HTMLElement | undefined, p = onScreen(g); if (el) el.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`; });

    const box = pop.current;
    if (!box || !shown) return;
    if (w < SMALL) { box.dataset.side = "bottom"; box.style.translate = ""; box.style.visibility = ""; return; }
    const { x, y } = map.project(middleOf(shown.line)), p = pad(), [pw, ph] = size.current as [number, number], off = 38;
    box.style.visibility = x > p.left - 40 && x < w + 10 && y > 0 && y < h ? "" : "hidden";
    const side = x + off + pw < w - 16 ? "right" : x - off - pw > p.left - 40 ? "left" : "top";
    let top = y - ph - 34;
    if (side !== "top") {
      top = Math.max(p.top - 20, Math.min(h - ph - 20, y - ph * 0.62));
      box.style.setProperty("--arrow", `${Math.max(24, Math.min(ph - 24, y - top))}px`);
    }
    box.dataset.side = side;
    box.style.translate = `${Math.round(side === "right" ? x + off : side === "left" ? x - off - pw : x - pw / 2)}px ${Math.round(top)}px`;
  };
  const latest = useRef(follow);
  useLayoutEffect(() => { latest.current = follow; follow(); });
  // A pin that parted or joined glides to its new place and never blinks.
  const seen = useRef(new Set<string>());
  useLayoutEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    groups.forEach((g, i) => {
      const start = from.current.get(g.roadworks[0]!.id), el = list.current?.children[i]?.firstElementChild;
      if (calm || !start || !el || seen.current.has(idsOf(g))) return;
      const to = onScreen(g);
      el.animate({ translate: [`${start.x - to.x}px ${start.y - to.y}px`, "0px 0px"] }, { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    });
    seen.current = new Set(groups.map(idsOf));
  }, [groups]);
  useEffect(() => {
    const move = () => latest.current();
    map.on("move", move);
    map.on("resize", move);
    return () => { map.off("move", move); map.off("resize", move); };
  }, [map]);
  // A picture that arrives late makes the box taller.
  useEffect(() => {
    if (!shown || !pop.current) return;
    const box = pop.current;
    const watch = new ResizeObserver(() => { size.current = [box.offsetWidth, box.offsetHeight]; latest.current(); });
    watch.observe(box);
    return () => watch.disconnect();
  }, [shown?.place ?? shown?.id]);

  const pick = (e: MouseEvent, g: Group) => {
    // The map below must not take this press as its own.
    e.stopPropagation();
    // Keys send no place. A drag that ends on the pin is not a press.
    if (e.detail && Math.hypot(e.clientX - press.current[0]!, e.clientY - press.current[1]!) > 4) return;
    onHover(null);
    const same = g.roadworks.every((d) => Math.hypot(d.at[0] - g.roadworks[0]!.at[0], d.at[1] - g.roadworks[0]!.at[1]) < 0.0004);
    if (g.area) onNear([g.area], true);
    else if (g.name && g.roadworks.length === 1) onNear(g.roadworks.map((d) => d.line));
    else if (g.roadworks.length === 1 || same || map.getZoom() >= CLOSEST) onPick(g.roadworks[0]!.id, g.roadworks.map((d) => d.id));
    else onNear(g.roadworks.map((d) => d.line));
  };

  return (
    <>
      {layer ? createPortal(
        <div ref={list} className="animate-[fade-in_0.3s_var(--ease-out)]">{groups.map((g) => {
          const d = g.roadworks[0]!, one = !g.name && g.roadworks.length === 1, Mark = TONE_ICON[d.tone], logo = one ? d.logo : null;
          const cities = [...new Set(g.roadworks.flatMap((o) => (o.city ? [CITIES[o.city].name] : [])))];
          const on = g.roadworks.some((o) => o.id === chosen?.id || o.id === kept), lit = g.roadworks.some((o) => o.id === active);
          return (
            <button key={d.id} type="button"
              aria-label={one ? `${d.road ?? "Roadwork"}, ${cities[0] ?? ""}, ${TONE_LABEL[d.tone]}` : `${g.roadworks.length} roadworks in ${g.name ?? cities.join(", ")}. Come closer`}
              onPointerDown={(e) => { press.current = [e.clientX, e.clientY]; }} onClick={(e) => pick(e, g)} onDoubleClick={(e) => e.stopPropagation()} onMouseMove={(e) => e.stopPropagation()}
              onPointerEnter={(e) => { if (one && e.pointerType === "mouse" && !map.isMoving()) onHover(d.id); }} onPointerLeave={() => onHover(null)}
              className={cn("group absolute top-0 left-0 will-change-[translate] hover:z-2 focus-visible:z-2 focus-visible:outline-none", (on || lit) && "z-3")}>
              <span className="block"><span data-dot className={cn("grid place-items-center rounded-full transition-[scale,box-shadow,background-color] duration-150 group-hover:scale-108 group-focus-visible:outline-2 group-focus-visible:outline-offset-3 group-focus-visible:outline-primary-hover", lit && "scale-108",
                one ? "relative pointer-coarse:after:absolute pointer-coarse:after:-inset-1.5 bg-surface shadow-[0_0_0_1px_var(--line),0_4px_12px_rgb(16_24_20/.18)]" : "-mt-[22px] -ml-[22px] h-11 w-11 bg-foreground font-semibold text-white tabular-nums shadow-[0_0_0_5px_rgb(16_24_20/.12)]",
                one && (logo ? "-m-[21px] size-[42px]" : "-m-[18px] size-9"), one && (on || lit) && "shadow-[0_0_0_3px_var(--brand),0_4px_12px_rgb(16_24_20/.18)]", !one && (on || lit) && "bg-primary shadow-[0_0_0_5px_rgb(113_213_97/.55)]")}>
                {logo ? <><img src={logo} alt="" width={30} height={30} draggable={false} className="size-[30px] object-contain" /><span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-surface shadow-[0_0_0_1px_var(--line)]"><Mark size={14} weight="fill" className={TONE_TEXT[d.tone]} /></span></>
                  : one ? <Mark size={20} weight="fill" className={TONE_TEXT[d.tone]} /> : g.roadworks.length}
              </span>
              {g.name ? <span className="absolute top-[27px] left-0 -translate-x-1/2 text-sm leading-[18px] font-semibold whitespace-nowrap [text-shadow:0_0_3px_#fff,0_0_3px_#fff,0_0_5px_#fff,0_0_5px_#fff]">{g.name}</span> : null}</span>
            </button>
          );
        })}</div>, layer) : null}
      {shown ? (
        <div key={shown.place ?? shown.id} ref={(el) => { if (el) pop.current = el; }} data-side="right" style={{ "--arrow": "50%" } as CSSProperties}
          className="group/pop absolute top-0 left-0 z-10 w-72 data-[side=bottom]:inset-x-3 data-[side=bottom]:top-auto data-[side=bottom]:bottom-9 data-[side=bottom]:w-auto">
          <div data-state={chosen ? "open" : "closed"} className="grow relative rounded-lg bg-surface shadow-float ring-1 ring-line group-data-[side=bottom]/pop:origin-bottom group-data-[side=left]/pop:origin-[100%_var(--arrow)] group-data-[side=right]/pop:origin-[0_var(--arrow)] group-data-[side=top]/pop:origin-bottom">
            <i aria-hidden className="absolute size-4 rotate-45 bg-surface group-data-[side=bottom]/pop:hidden group-data-[side=left]/pop:top-(--arrow) group-data-[side=left]/pop:-right-[7px] group-data-[side=left]/pop:-mt-2 group-data-[side=right]/pop:top-(--arrow) group-data-[side=right]/pop:-left-[7px] group-data-[side=right]/pop:-mt-2 group-data-[side=top]/pop:-bottom-[7px] group-data-[side=top]/pop:left-1/2 group-data-[side=top]/pop:-ml-2" />
            {shown.details}
          </div>
        </div>
      ) : null}
    </>
  );
}
