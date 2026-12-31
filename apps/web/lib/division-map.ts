/** The small map of one division: its shape, and its roads that grow out of the main town to every roadwork. */
import { ink, mx, my, scale, surface, trace, type Atlas, type Shape, type Spot, type Surface, type View } from "./atlas";
import { glow, grower, growFrom, timeAt, traceNet, type Net } from "./network";
import { CITIES, type Division } from "./places";

type Land = { own: Shape[]; box: [number, number, number, number]; atlas: Atlas; net: Net; minor: Net["lines"]; main: Net["lines"] };
export type Picture = Land & { dots: { x: number; y: number; t: number }[] };

/** Is the point inside this closed line? */
export const holds = (p: Float64Array, x: number, y: number) => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const yi = p[i + 1]!, yj = p[j + 1]!; if (yi > y !== yj > y && x < ((p[j]! - p[i]!) * (y - yi)) / (yj - yi) + p[i]!) hit = !hit; } return hit; };

const known = new Map<Division, Land>();
/** The network of a division is worked out once. The page asks for it early, in a free moment, so nothing waits when the card comes into view. */
export function landOf(atlas: Atlas, division: Division): Land {
  const old = known.get(division);
  if (old) return old;
  const own = atlas.shape.filter((s) => s.n === division), town = CITIES[division].center;
  const box = own.reduce((o, { b }): Land["box"] => [Math.min(o[0], b[0]), Math.min(o[1], b[1]), Math.max(o[2], b[2]), Math.max(o[3], b[3])], [9, 9, -9, -9] as Land["box"]);
  const near = atlas.road.filter(({ b }) => b[2] >= box[0] && b[0] <= box[2] && b[3] >= box[1] && b[1] <= box[3]);
  const inside = ({ p }: Shape) => { for (let i = 0; i < p.length; i += 2) if (own.some((o) => p[i]! >= o.b[0] && p[i]! <= o.b[2] && p[i + 1]! >= o.b[1] && p[i + 1]! <= o.b[3] && holds(o.p, p[i]!, p[i + 1]!))) return true; return false; };
  const net = growFrom(near.filter(inside), [{ x: mx(town[0]), y: my(town[1]) }]);
  const land = { own, box, atlas, net, minor: net.lines.filter((l) => l.c), main: net.lines.filter((l) => !l.c) };
  known.set(division, land);
  return land;
}
export function pictureOf(atlas: Atlas, division: Division, spots: Spot[]): Picture {
  const land = landOf(atlas, division);
  return { ...land, dots: spots.map((s) => ({ x: s.x, y: s.y, t: timeAt(land.net, s) })) };
}

const viewIn = ({ w, h }: Surface, { box }: Land, gap: number): View => ({ x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, z: Math.log2(Math.min((w - gap * 2) / (box[2] - box[0]), (h - gap * 2) / (box[3] - box[1])) / 256) });
const LINE = { minor: "#c5d3c9", main: "#7f9c8a", light: "#3f9a52" };

function dot({ c, w, h }: Surface, v: View, d: { x: number; y: number }, r: number) {
  const s = scale(v.z);
  c.beginPath(); c.arc((d.x - v.x) * s + w / 2, (d.y - v.y) * s + h / 2, r, 0, 7); c.fillStyle = "#16402c"; c.fill(); c.lineWidth = 1; c.strokeStyle = "#ffffff"; c.stroke();
}

/** One card. It draws the land once. Growing adds only the new pieces of road, and the light runs over a finished copy. */
export function card(canvas: HTMLCanvasElement, picture: Picture, big: boolean) {
  const { own, atlas, net, minor, main, dots } = picture, size = big ? 3.4 : 2.6, thin = big ? 1 : 0.7, thick = big ? 1.5 : 1;
  let S = surface(canvas), v = viewIn(S, picture, big ? 34 : 16);
  const land = () => {
    S = surface(canvas); v = viewIn(S, picture, big ? 34 : 16);
    const { c, w, h } = S;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    if (!w) return;
    trace(S, v, own, true); c.fillStyle = "#ffffff"; c.fill(); ink(c, "#9fb0a5", (big ? 1.2 : 1) * 2);
    // From here on only what lies on the land is drawn. That is much lighter than cutting along the border.
    c.globalCompositeOperation = "source-atop";
    trace(S, v, atlas.river); ink(c, "#d3ece6", big ? 2.2 : 1.3);
    trace(S, v, atlas.dist); ink(c, "#e6ebe7", 1);
  };
  const whole = () => {
    land();
    if (!S.w) return;
    traceNet(S, v, minor, 0, 99); ink(S.c, LINE.minor, thin);
    traceNet(S, v, main, 0, 99); ink(S.c, LINE.main, thick);
    S.c.globalCompositeOperation = "source-over";
    for (const d of dots) dot(S, v, d, size);
  };
  return {
    whole,
    /** `step` goes from 0 to 1. */
    grow() {
      land();
      const small = grower(minor), large = grower(main);
      return (k: number) => {
        const { c } = S, at = k * net.most * 1.12;
        c.globalCompositeOperation = "source-atop";
        small(S, v, at); ink(c, LINE.minor, thin);
        large(S, v, at); ink(c, LINE.main, thick);
        c.globalCompositeOperation = "source-over";
        // A roadwork appears when its road is there.
        for (const d of dots) { const e = (at - d.t) / (net.most * 0.1); if (e > 0 && e < 1.6) dot(S, v, d, size * (1 - (1 - Math.min(1, e)) ** 3)); }
      };
    },
    light() {
      const copy = document.createElement("canvas");
      copy.width = canvas.width; copy.height = canvas.height;
      copy.getContext("2d")!.drawImage(canvas, 0, 0);
      return (k: number) => {
        const { c, w, h } = S;
        c.globalCompositeOperation = "copy";
        c.drawImage(copy, 0, 0, w, h);
        c.globalCompositeOperation = "source-atop";
        glow(S, v, net, k * net.most * 1.2, net.most * 0.2, LINE.light, big ? 2.4 : 1.8, Math.sin(Math.PI * Math.min(1, k)) ** 0.5);
        c.globalCompositeOperation = "source-over";
        for (const d of dots) dot(S, v, d, size);
      };
    },
  };
}
