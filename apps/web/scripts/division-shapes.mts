/** Writes lib/division-shapes.ts: the outline of every division as one small drawing, so a card has its map before any file is loaded. Run it again when public/atlas.json changes: node scripts/division-shapes.mts */
import { readFileSync, writeFileSync } from "node:fs";

type Row = { k: string; n?: string; p?: number[] };
const mx = (lng: number) => (lng + 180) / 360;
const my = (lat: number) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const shapes: Record<string, [number, number][][]> = {};
for (const row of JSON.parse(readFileSync("public/atlas.json", "utf8")) as Row[]) {
  if (row.k !== "shape" || !row.p || !row.n) continue;
  const line: [number, number][] = [];
  for (let i = 0, x = 0, y = 0; i < row.p.length; i += 2) { x += row.p[i]!; y += row.p[i + 1]!; line.push([mx(x / 1e5), my(y / 1e5)]); }
  (shapes[row.n] ??= []).push(line);
}
const out = Object.entries(shapes).map(([name, lines]) => {
  const all = lines.flat(), left = Math.min(...all.map((p) => p[0])), top = Math.min(...all.map((p) => p[1])), wide = Math.max(...all.map((p) => p[0])) - left, high = Math.max(...all.map((p) => p[1])) - top;
  const k = 600 / Math.max(wide, high);
  const d = lines.map((line) => { let px = 0, py = 0; return line.map(([x, y], i) => { const X = Math.round((x - left) * k), Y = Math.round((y - top) * k), step = `${i ? "l" : "M"}${i ? X - px : X} ${i ? Y - py : Y}`; px = X; py = Y; return step; }).join("") + "z"; }).join("");
  return `  ${name}: { box: "0 0 ${Math.round(wide * k)} ${Math.round(high * k)}", d: "${d}" },`;
});
writeFileSync("lib/division-shapes.ts", `/** Made by scripts/division-shapes.mts from public/atlas.json. Do not change it by hand. */\nimport type { Division } from "./places";\n\nexport const SHAPES: Record<Division, { box: string; d: string }> = {\n${out.join("\n")}\n};\n`);
