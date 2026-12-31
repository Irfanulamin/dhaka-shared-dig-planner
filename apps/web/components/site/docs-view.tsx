"use client";
import { ChatCircleDots, Eye, EyeSlash, Handshake, Info, MagnifyingGlass, Scales, WarningCircle } from "@phosphor-icons/react";
import { STATUS_ICON } from "@/components/marks";
import { ROLE_ICON } from "@/components/panel/handoff";
import { Grid, List, ListRow, Note, PageTitle, Round, Rows, Section } from "@/components/panel/parts";
import { DEMO, DEMO_PASSWORD } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/labels";
import type { Role } from "@/lib/sample/data";

const WAY = [
  { icon: STATUS_ICON.draft, title: "An agency draws a roadwork", line: "The road, the days and how many lanes close." },
  { icon: Handshake, title: "The planner compares", line: "Two roadworks that meet on one road become one shared roadwork." },
  { icon: ROLE_ICON.city, title: "The city office decides", line: "It adds what the road needs, such as a school gate that must stay free." },
  { icon: STATUS_ICON.working, title: "The road opens once", line: "Everybody can see who works there and until when." },
  { icon: STATUS_ICON.closed, title: "The repair is checked", line: "The officer closes the roadwork or sends the crew back." },
];
const WHO = [
  { icon: ROLE_ICON.agency, title: "Agency planner", line: "Files roadworks in the districts where the agency works, and answers when a shared roadwork is suggested." },
  { icon: ROLE_ICON.city, title: "City officer", line: "Approves or rejects the roadworks of one district, and checks the repair." },
  { icon: ROLE_ICON.admin, title: "Super admin", line: "Lets organisations join, makes accounts and sets the rules, but decides about no road. Every change stands in a log that nobody can edit." },
];
const SEES = [
  { icon: Eye, title: "Everybody", line: "Approved roadworks only, in all eight divisions." },
  { icon: ROLE_ICON.agency, title: "An agency", line: "All of its own plans." },
  { icon: EyeSlash, title: "Two agencies whose plans meet", line: "Only that somebody plans work there and in which month, until both say yes to a shared roadwork." },
];
const AI = [
  { icon: ChatCircleDots, title: "OG answers the public", line: "A chat that understands follow-up questions and shows a source for every sentence." },
  { icon: MagnifyingGlass, title: "It helps the city officer", line: "It says what could go wrong with a roadwork, and why." },
  { icon: Scales, title: "It compares the weeks of a shared roadwork", line: "Fixed rules find the clashes, and a person makes every decision." },
];
const LIMITS = ["Money and days saved are estimates with an assumed repair price.", "The planner cannot see a roadwork that nobody files.", "The AI can be wrong. Without it, the fixed rules still work.", "The rules in the library come from news reports, not from the original documents."];
const MADE = [
  { name: "Website", value: "Next.js, React, Tailwind CSS, Radix UI, Motion, React Hook Form, Zod, Zustand, Phosphor Icons and the font Inter Tight" },
  { name: "Server", value: "FastAPI, Pydantic, psycopg, PyJWT and HTTPX, with data and sign-in built for Supabase" },
  { name: "Map", value: "MapLibre GL with mapcn. Streets from OpenFreeMap in our own colors, with CARTO as backup, both with OpenMapTiles and © OpenStreetMap contributors. Borders from geoBoundaries. Place search from Barikoi" },
  { name: "AI", value: "Gemini, and gpt-oss on Groq and Cloudflare. The chat takes ideas from Kokonut UI, and the way the ball of OG breathes is adapted from ElevenLabs UI (MIT License). Claude Code wrote most of the code" },
  { name: "Goal", value: "UN Sustainable Development Goal 17, target 17.17: partnerships between public offices, companies and civil society" },
];
const Lines = ({ items }: { items: typeof WHO }) => <List>{items.map((i) => <li key={i.title}><ListRow wrap {...i} /></li>)}</List>;

export function DocsView() {
  return (
    <main className="site-page site-in pb-20">
      <PageTitle title="How the planner works" line="Agencies put their roadworks on one map, the planner finds those that meet, and the road is opened once." />
      <div className="-mx-2 rounded-[2rem] bg-page p-3 md:p-4">
        <Grid>
          <Section title="From plan to closed road" line="Every roadwork goes this way, in every district.">
            <ol className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
              {WAY.map((w, i) => (
                <li key={w.title} className="relative flex gap-3 lg:block">
                  {i < WAY.length - 1 ? <span aria-hidden className="absolute top-5 right-[-0.75rem] left-13 h-px bg-line max-lg:hidden" /> : null}
                  <Round icon={w.icon} className="relative" />
                  <div className="lg:mt-3"><p className="font-medium text-balance">{w.title}</p><p className="mt-0.5 text-sm text-pretty text-muted">{w.line}</p></div>
                </li>
              ))}
            </ol>
          </Section>
          <Section span={7} title="Who does what"><Lines items={WHO} /></Section>
          <Section span={5} title="Who sees what"><Lines items={SEES} /></Section>
          <Section span={5} title="What the AI does" line="It may use only the roadworks and a small library of published rules."><Lines items={AI} /></Section>
          <Section span={7} title="Try it yourself" line="Every sample account has the same password.">
            <Rows items={[...(Object.keys(DEMO) as Role[]).map((r) => ({ name: ROLE_LABEL[r], value: <span className="break-words select-all">{DEMO[r]}</span> })), { name: "Password", value: <span className="select-all">{DEMO_PASSWORD}</span> }]} />
            <div className="mt-auto pt-3"><Note icon={Info} tone="warn">Every roadwork, date, person and note is invented, and today is always 31 December 2026. The agencies exist, but none of them supplied data or took part.</Note></div>
          </Section>
          <Section title="What it cannot do"><ul className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">{LIMITS.map((l) => <li key={l} className="flex gap-2.5 text-pretty"><WarningCircle size={20} className="mt-0.5 shrink-0 text-muted" />{l}</li>)}</ul></Section>
          <div id="credits" className="scroll-mt-28 lg:col-span-12"><Section title="Goal and credits"><Rows items={MADE} /></Section></div>
        </Grid>
      </div>
    </main>
  );
}
