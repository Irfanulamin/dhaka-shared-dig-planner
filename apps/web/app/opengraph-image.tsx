import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Bangladesh Shared Dig Planner: see who is digging your road, and until when";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ShareImage() {
  const [normal, bold] = await Promise.all([400, 600].map((w) => readFile(join(process.cwd(), `assets/inter-tight-${w}.ttf`))));
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#16402c", color: "#ffffff", fontFamily: "Inter Tight" }}>
      <svg width="1056" height="230" viewBox="0 0 1056 230" fill="none">
        <path d="M-90 40H240C400 40 400 115 560 115M-90 190H240C400 190 400 115 560 115" stroke="#ffffff" strokeWidth="26" />
        <path d="M560 115H1140" stroke="#71d561" strokeWidth="60" strokeLinecap="round" />
      </svg>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.1, letterSpacing: -2 }}>See who is digging your road, and until when</div>
        <div style={{ fontSize: 30, marginTop: 22, color: "#a7e49e" }}>Bangladesh Shared Dig Planner</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Inter Tight", data: normal!, weight: 400 }, { name: "Inter Tight", data: bold!, weight: 600 }] },
  );
}
