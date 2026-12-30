// Draws every icon from one mark: node scripts/make-icons.mjs
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const INK = "#1b4332", LIME = "#95d5b2", WHITE = "#ffffff";
const mark = (lines, cut) => `<g fill="none" stroke-linecap="round"><path d="M12 18H18C27 18 27 32 36 32M12 46H18C27 46 27 32 36 32" stroke="${lines}" stroke-width="7"/><path d="M36 32H51" stroke="${cut}" stroke-width="13"/></g>`;
const svg = (inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${inside}</svg>\n`;
/** Phones cut the corners themselves, so these fill the square and keep the mark inside the safe circle. */
const full = (scale) => svg(`<rect width="64" height="64" fill="${INK}"/><g transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})">${mark(WHITE, LIME)}</g>`);

const rounded = svg(`<rect width="64" height="64" rx="15" fill="${INK}"/>${mark(WHITE, LIME)}`);
const mono = svg(`<g transform="translate(6.4 6.4) scale(.8)">${mark(INK, INK)}</g>`);
await writeFile("app/icon.svg", rounded);
await writeFile("public/icons/logo.svg", rounded);
await writeFile("public/icons/logo-one-color.svg", mono);

const png = (source, size, file) => sharp(Buffer.from(source), { density: 1200 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);
await Promise.all([
  png(rounded, 192, "public/icons/icon-192.png"),
  png(rounded, 512, "public/icons/icon-512.png"),
  png(full(0.74), 192, "public/icons/maskable-192.png"),
  png(full(0.74), 512, "public/icons/maskable-512.png"),
  png(mono, 512, "public/icons/monochrome-512.png"),
  png(full(0.86), 180, "app/apple-icon.png"),
]);
