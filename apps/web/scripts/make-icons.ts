// Draws every icon from the logo: node scripts/make-icons.ts
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const INK = "#16402c", LIME = "#71d561", WHITE = "#ffffff";
// The app icon is the "li" of the logo, because the whole word is too small to read in a square.
const paths = [...(await readFile("public/icons/logo.svg", "utf8")).matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
const [stem, dot] = [paths[2], paths[5]];
const mark = (letter: string, point: string) => `<g transform="translate(-16.44 6.8) scale(.56)"><path d="${stem}" fill="${letter}"/><path d="${dot}" fill="${point}"/></g>`;
const svg = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${inside}</svg>\n`;
/** Phones cut the corners themselves, so these fill the square and keep the mark inside the safe circle. */
const full = (scale: number) => svg(`<rect width="64" height="64" fill="${INK}"/><g transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})">${mark(WHITE, LIME)}</g>`);

const rounded = svg(`<rect width="64" height="64" rx="15" fill="${INK}"/>${mark(WHITE, LIME)}`);
const mono = svg(`<g transform="translate(6.4 6.4) scale(.8)">${mark(INK, INK)}</g>`);
await writeFile("app/icon.svg", rounded);
await writeFile("public/icons/logo-one-color.svg", mono);

const png = (source: string, size: number, file: string) => sharp(Buffer.from(source), { density: 1200 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);
await Promise.all([
  png(rounded, 192, "public/icons/icon-192.png"),
  png(rounded, 512, "public/icons/icon-512.png"),
  png(full(0.74), 192, "public/icons/maskable-192.png"),
  png(full(0.74), 512, "public/icons/maskable-512.png"),
  png(mono, 512, "public/icons/monochrome-512.png"),
  png(full(0.86), 180, "app/apple-icon.png"),
]);
