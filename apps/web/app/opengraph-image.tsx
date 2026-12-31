import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DOTS, LETTERS, WORDMARK_BOX } from "@/lib/wordmark";

export const alt = "Oligoli, the shared roadwork planner of Bangladesh: see who is working on your road, and until when";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ShareImage() {
  const [normal, bold] = await Promise.all([400, 600].map((w) => readFile(join(process.cwd(), `assets/inter-tight-${w}.ttf`))));
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#16402c", color: "#ffffff", fontFamily: "Inter Tight" }}>
      <svg width="467" height="180" viewBox={WORDMARK_BOX}>
        {LETTERS.map((d) => <path key={d} d={d} fill="#ffffff" fillRule="evenodd" />)}
        {DOTS.map((d) => <path key={d} d={d} fill="#71d561" />)}
      </svg>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.1, letterSpacing: -2 }}>See who is working on your road, and until when</div>
        <div style={{ fontSize: 30, marginTop: 22, color: "#a7e49e" }}>The shared roadwork planner of Bangladesh</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Inter Tight", data: normal!, weight: 400 }, { name: "Inter Tight", data: bold!, weight: 600 }] },
  );
}
