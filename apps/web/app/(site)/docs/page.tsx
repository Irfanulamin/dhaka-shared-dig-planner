import type { Metadata } from "next";
import { DEMO, DEMO_PASSWORD } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/labels";
import type { Role } from "@/lib/sample/data";

export const metadata: Metadata = { title: "How it works" };

const PARTS = [
  ["What it does", "Agencies put their planned digs on one map. The planner finds digs that meet and suggests one shared dig. The city decides, and everybody can see who digs a road and until when."],
  ["Who does what", "An agency planner draws a dig and sends it in. A city officer adds what the road needs, such as a school gate that must stay free, then decides. After the repair the officer closes the dig or sends the crew back."],
  ["The super admin", "Runs the planner but decides about no road. The super admin lets new organisations join, makes and switches off accounts, sets the rules and the AI, and can look at the planner as another person without changing anything. Every change is in a log that nobody can edit."],
  ["Who sees what", "The public sees approved digs only. An agency sees its own plans. When two plans meet, each learns only that somebody plans work there and in which month, until both say yes to a shared dig."],
  ["What the AI does", "It tells a city officer what could go wrong with a dig, answers questions from the public in a chat that understands follow-ups, and compares the weeks of a shared dig. It may use only facts from the planner and a small library of published rules, and every claim shows its source. Fixed rules find the clashes, and a person makes every decision."],
  ["Simulated data", "Every dig, date, person and note is invented, and today is always 31 December 2026. The agencies exist, but none of them supplied data or took part."],
] as const;
const LIMITS = ["Money and days saved are estimates with an assumed repair price.", "The planner cannot see a dig that nobody files.", "The AI can be wrong. Without it, the fixed rules still work.", "The rules in the library come from news reports, not from the original documents."];
const MADE = "Next.js, React, Tailwind CSS, Radix UI, Motion, mapcn with MapLibre GL, React Hook Form, Zod, Zustand, Phosphor Icons and the font Onest. The server uses FastAPI, Pydantic, psycopg, PyJWT and HTTPX. Data and sign-in are built for Supabase, AI answers for Gemini and gpt-oss on Groq and Cloudflare, and place search for Barikoi. The street map comes from OpenFreeMap in our own colors, with CARTO as backup, both with OpenMapTiles and OpenStreetMap data. The chat takes ideas from Kokonut UI. The map on the front page is drawn from OpenStreetMap roads and geoBoundaries borders. Claude Code wrote most of the code.";

export default function Docs() {
  return (
    <main className="mx-auto min-h-svh max-w-3xl px-5 pt-28 pb-20">
      <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.75rem)] leading-tight font-semibold tracking-tight">How the planner works</h1>
      {PARTS.map(([title, text]) => <section key={title} className="mt-9"><h2 className="text-xl font-semibold">{title}</h2><p className="mt-2 leading-relaxed text-pretty">{text}</p></section>)}
      <section className="mt-9"><h2 className="text-xl font-semibold">Try it</h2><p className="mt-2 leading-relaxed">Every sample account has the password <span className="font-medium select-all">{DEMO_PASSWORD}</span></p>
        <dl className="mt-3 divide-y rounded-lg border bg-surface text-sm">{(Object.keys(DEMO) as Role[]).map((r) => <div key={r} className="grid gap-x-4 px-4 py-3 sm:grid-cols-2"><dt className="text-muted">{ROLE_LABEL[r]}</dt><dd className="font-medium select-all">{DEMO[r]}</dd></div>)}</dl></section>
      <section className="mt-9"><h2 className="text-xl font-semibold">Limits</h2><ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul></section>
      <section className="mt-9"><h2 className="text-xl font-semibold">Goal and credits</h2><p className="mt-2 leading-relaxed text-pretty">UN Sustainable Development Goal 17, target 17.17: partnerships between public offices, companies and civil society.</p><p className="mt-3 leading-relaxed text-pretty">{MADE}</p></section>
    </main>
  );
}
