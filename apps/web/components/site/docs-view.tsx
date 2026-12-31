import { ArrowSquareOut, Check, Info, Minus } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { Contents } from "@/components/docs/contents";
import { Commands, CopyButton } from "@/components/docs/copy";
import { AiDiagram, BuildDiagram, DataTables, LifeDiagram, SharedDiagram } from "@/components/docs/diagrams";
import { PageTitle } from "@/components/docs/title";
import { Button } from "@/components/ui/button";
import { DEMO, DEMO_PASSWORD } from "@/lib/demo";
import pkg from "@/package.json";

const CODE = "https://github.com/Irfanulamin/oligoli";
const PARTS = [
  ["overview", "What it is"], ["try", "Try it yourself"], ["life", "The life of a roadwork"], ["shared", "Sharing a roadwork"], ["roles", "Who may do what"], ["build", "How it is built"], ["ai", "What the AI does"],
  ["data", "The database"], ["api", "The API"], ["setup", "Run it yourself"], ["tests", "Tests"], ["credits", "Tools and AI we used"], ["limits", "Invented data and limits"],
] as const;

const TRY = [
  { role: "Agency planner", email: DEMO.agency, does: "Open Clashes and answer the shared roadwork on Pragati Sarani, or draw a new roadwork on the map." },
  { role: "City officer", email: DEMO.city, does: "Open the review queue, ask the AI what could go wrong, then approve or reject. A shared roadwork on Mirpur Road waits for you." },
  { role: "Super admin", email: DEMO.admin, does: "Answer a request to join, change a planning rule and find it in the change log. System starts the sample again." },
];

type May = boolean | string;
const MAY: [what: string, visitor: May, agency: May, city: May, admin: May][] = [
  ["See approved, open and finished roadworks", true, true, true, true],
  ["Ask OG a question", true, true, true, true],
  ["See plans that wait for approval", false, "Own", true, true],
  ["Plan a roadwork, start it, report a delay", false, "Own", false, false],
  ["Say yes or no to sharing", false, "Own", false, false],
  ["Approve, reject and check the repair", false, false, "Own area", false],
  ["Add what the road needs, such as a school gate", false, false, "Own area", false],
  ["Change your own name and picture", false, true, true, true],
  ["Read the change log", false, "Own", "Roadworks", true],
  ["Manage organisations, people, rules and the AI", false, false, false, true],
];
const Cell = ({ may }: { may: May }) => (
  <td className="px-1 py-2.5 text-center text-xs sm:text-sm">{typeof may === "string" ? may : may ? <><Check size={18} className="mx-auto" aria-hidden /><span className="sr-only">Yes</span></> : <><Minus size={16} className="mx-auto text-line-strong" aria-hidden /><span className="sr-only">No</span></>}</td>
);

const has = pkg.dependencies, dev = pkg.devDependencies;
const TOOLS: { group: string; rows: [name: string, use: string][] }[] = [
  { group: "Website", rows: [
    [`Next.js ${has.next}, React ${has.react}, TypeScript ${dev.typescript}`, "The pages and everything that reacts to a click"],
    [`Tailwind CSS ${dev.tailwindcss}, clsx, tailwind-merge`, "The look, on top of our own colors and sizes"],
    [`Radix UI ${has["radix-ui"]}, React DayPicker ${has["react-day-picker"]}`, "Windows, menus, tooltips and the calendar, for keyboard and screen readers"],
    [`Motion ${has.motion}`, "Movement"],
    [`React Hook Form ${has["react-hook-form"]}, Zod ${has.zod}`, "Forms and their messages"],
    [`Zustand ${has.zustand}`, "What the page remembers while it is open"],
    [`Phosphor Icons ${has["@phosphor-icons/react"]}, Inter Tight`, "Icons and the font"],
    [`Scalar ${has["@scalar/api-reference-react"]}`, "The page that shows and tries the API"],
    [`sharp ${dev.sharp}`, "Made the app icons"],
  ] },
  { group: "Server", rows: [
    ["Python 3.12, FastAPI 0.170.7, Pydantic 2.14.4", "The routes, and the check of everything that is sent"],
    ["psycopg 3.3.11, HTTPX 0.29.0, PyJWT 2.15.1, python-dotenv 1.2.5", "Database, outside services, sign-in tokens and settings"],
    ["google-genai 3.12.0", "Talks to Gemini"],
    ["pytest 9.2.0, Uvicorn 0.58.0, pgserver 0.1.4", "Tests, and a small database for your own computer"],
  ] },
  { group: "Map and places", rows: [
    [`MapLibre GL ${has["maplibre-gl"]}, mapcn`, "Draws the map. The map component began as mapcn and was changed"],
    ["OpenFreeMap, CARTO, OpenMapTiles", "Map pictures, in our own colors"],
    ["© OpenStreetMap contributors", "Streets and names"],
    ["geoBoundaries", "Borders of the districts"],
    ["Barikoi", "Place search"],
  ] },
  { group: "Data and hosting", rows: [
    ["Supabase", "PostgreSQL with pgvector, and the sign-in"],
    ["Vercel", "Runs the website and the server"],
    ["Cloudinary", "Keeps the profile pictures. A picture goes there straight from the browser"],
  ] },
  { group: "AI inside the product", rows: [
    ["Gemini 3.5 Flash-Lite", "Chat, risks and advice on weeks, asked first"],
    ["gemini-embedding-2", "Search by meaning in the rules library"],
    ["gpt-oss-120b on Groq and on Cloudflare", "The two backups"],
  ] },
  { group: "Official logos", rows: [
    ["21 agencies, 9 city corporations and 1 municipality", "Taken from their own websites or from the public logo collections SeekLogo and VectorSeek, only to show who is who. They belong to their owners. The others show an icon"],
  ] },
  { group: "Ideas and parts from others", rows: [
    ["Kokonut UI (MIT)", "Ideas for the chat"],
    ["ElevenLabs UI (MIT)", "How the ball of OG breathes, adapted"],
    ["Bklit UI (MIT)", "The idea of the graph with bars and lines"],
  ] },
];

const LIMITS = [
  "Every roadwork, person, date and note is invented. The agencies and their logos are real, but none of them supplied data, took part or approved this.",
  "Today is always 31 December 2026, so the sample looks the same every time.",
  "Days and money saved are estimates. The repair price of 5,000 taka per square metre is our assumption.",
  "20 m, 180 days and 50 m are starting values. Engineers should check them, and a super admin can change them.",
  "The planner cannot see a roadwork that nobody files.",
  "The rules library was written from news reports, not from the original documents.",
  "The AI can be wrong. Its sources are shown, and it changes nothing by itself.",
  "Starting the sample again also clears the change log, and gives everybody the first name and no picture.",
  "Everybody shares the three sample accounts, so a new name or picture there is seen by all.",
];

const Part = ({ id, title, line, children }: { id: (typeof PARTS)[number][0]; title: string; line?: ReactNode; children: ReactNode }) => (
  <section id={id} tabIndex={-1} aria-labelledby={`h-${id}`} className="scroll-mt-28 outline-none">
    <h2 id={`h-${id}`} className="text-h3">{title}</h2>
    {line ? <p className="mt-2 max-w-2xl text-muted">{line}</p> : null}
    <div className="mt-6">{children}</div>
  </section>
);
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-3 hover:decoration-foreground">{children}</a>;

export function DocsView() {
  return (
    <main className="site-page site-in pb-24">
      <PageTitle title="How Oligoli works" line="What it does, how to try it, how it is built, and what it cannot do."
        action={<div className="flex flex-wrap gap-2.5"><Button asChild kind="primary" className="h-11 px-5"><Link href="/docs/api" prefetch={false}>Open the API</Link></Button><Button asChild className="h-11 px-5"><a href={CODE} target="_blank" rel="noreferrer">Code on GitHub<ArrowSquareOut size={16} aria-hidden /></a></Button></div>} />
      <div className="mt-10 grid grid-cols-1 gap-x-14 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <Contents parts={PARTS} />
        <div className="grid min-w-0 gap-y-18">
          <Part id="overview" title="What it is">
            <div className="grid max-w-3xl gap-4 leading-7">
              <p>In Bangladesh, the water, gas, power and internet agencies open the same road one after another. Pragati Sarani in Dhaka was opened 12 times between August 2021 and 2026, and the city spent about 15 crore taka on repairs, as <Out href="https://www.tbsnews.net/features/panorama/pragati-sarani-5-years-12-excavations-and-no-end-sight-1590916">The Business Standard</Out> reports. Permits exist. What is missing is one place where agencies see that their plans meet.</p>
              <p>Oligoli is that place. Agencies put their plans on one map, fixed rules find the plans that meet, both agencies agree on one shared roadwork, and the city office approves it. Everybody else can see who is working on a road and until when.</p>
            </div>
            <dl className="mt-6 grid gap-x-10 gap-y-4 sm:grid-cols-2">
              {[["For whom", "Planners in agencies, officers in city offices, and everybody who uses the road"], ["Goal", "UN goal 17, target 17.17: public offices and private companies working together"], ["Who would run it", "The city office that already gives the permits. Filing a plan becomes part of the permit"], ["Who could pay for it", "A small share of the road-cutting fees that agencies already pay. This is our proposal"]].map(([name, text]) => <div key={name}><dt className="font-semibold">{name}</dt><dd className="mt-0.5 text-muted">{text}</dd></div>)}
            </dl>
          </Part>

          <Part id="try" title="Try it yourself" line="The map, OG and this page are open to everybody. For the desks, use one of these accounts. You can also press its name on the sign-in page.">
            <ul className="divide-y border-y">
              {TRY.map((t) => (
                <li key={t.role} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[17rem_minmax(0,1fr)]">
                  <div><p className="font-semibold">{t.role}</p><p className="flex items-center gap-1 text-sm"><span className="select-all">{t.email}</span><CopyButton text={t.email} label={`Copy the email of the ${t.role.toLowerCase()}`} /></p></div>
                  <p className="text-muted">{t.does}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex flex-wrap items-center gap-x-1.5">Password for all three: <span className="font-semibold select-all">{DEMO_PASSWORD}</span><CopyButton text={DEMO_PASSWORD} label="Copy the password" /></p>
          </Part>

          <Part id="life" title="The life of a roadwork" line="Every roadwork goes the same way, in every district."><LifeDiagram /></Part>
          <Part id="shared" title="Sharing a roadwork" line="This is the heart of Oligoli. No AI is needed for it, only fixed rules and three people who say yes."><SharedDiagram /></Part>

          <Part id="roles" title="Who may do what" line="The server checks this for every request. Hiding a button is not enough.">
            <table className="w-full table-fixed text-sm">
              <colgroup><col className="w-[38%] sm:w-[44%]" /><col span={4} /></colgroup>
              <thead><tr className="text-xs sm:text-sm"><th scope="col" className="py-2 pr-2 text-left font-medium text-muted">Action</th>{["Visitor", "Agency", "City", "Admin"].map((r) => <th key={r} scope="col" className="px-1 py-2 font-semibold">{r}</th>)}</tr></thead>
              <tbody className="divide-y border-y">{MAY.map(([what, ...may]) => <tr key={what}><th scope="row" className="py-2.5 pr-2 text-left font-normal">{what}</th>{may.map((m, i) => <Cell key={i} may={m} />)}</tr>)}</tbody>
            </table>
          </Part>

          <Part id="build" title="How it is built" line="One repository with a website and a server. Both run in one Vercel project."><BuildDiagram /></Part>
          <Part id="ai" title="What the AI does" line="OG, our AI, answers questions from the public, tells a city officer if a roadwork looks fine and what could go wrong, and tells an agency which week is best for a shared roadwork. Our code finds the facts, and a person decides."><AiDiagram /></Part>
          <Part id="data" title="The database" line="PostgreSQL. No table can be reached from the browser, only the server reads and writes."><DataTables /></Part>

          <Part id="api" title="The API" line="Every route with who may call it, how often, and what it needs. You can send a request right on the page.">
            <div className="flex flex-wrap gap-2.5"><Button asChild kind="primary" className="h-11 px-5"><Link href="/docs/api" prefetch={false}>Open the API</Link></Button><Button asChild className="h-11 px-5"><a href="/api/v1/openapi.json" target="_blank" rel="noreferrer">OpenAPI file<ArrowSquareOut size={16} aria-hidden /></a></Button></div>
          </Part>

          <Part id="setup" title="Run it yourself" line="You need Node.js 22 or newer and Python 3.12. No key is needed: a small database runs on your computer, and fixed rules answer instead of the AI.">
            <div className="grid gap-4 xl:grid-cols-2">
              <Commands title="Server, on port 5000" lines={[`git clone ${CODE}.git`, "cd oligoli/apps/api", "python -m venv .venv", ".venv/Scripts/python -m pip install . --group dev", ".venv/Scripts/python -m app.seed", ".venv/Scripts/python -m uvicorn main:app --port 5000"]} />
              <Commands title="Website, on port 3000, in a second window" lines={["cd oligoli/apps/web", "npm install", "npm run dev"]} />
            </div>
            <p className="mt-4 max-w-2xl text-sm text-muted">On Mac and Linux, write .venv/bin/python. To use Supabase, the AI and the place search, copy .env.example to .env.local, fill in your own keys and run app.seed again.</p>
          </Part>

          <Part id="tests" title="Tests" line="They use their own small database and can be repeated as often as you like.">
            <div className="grid gap-4 xl:grid-cols-2">
              <Commands title="35 tests of the server" lines={["cd oligoli/apps/api", ".venv/Scripts/python -m pytest"]} />
              <Commands title="34 questions to the live AI, needs keys" lines={["cd oligoli/apps/api", ".venv/Scripts/python -m tests.eval_chat"]} />
            </div>
            <p className="mt-4 max-w-3xl text-muted">The server tests cover sign-in, what each role may see and do, hidden plans, sharing from both yes to approved, bad repairs, joining, profiles, the fixed rules without AI, and limits against misuse. On 31 December 2026 all 34 questions got the right sources and the right answer. We improved the chat with these same questions and later reworded four of them, so this shows a direction and not a guarantee. Answers about the whole country were improved after this run.</p>
          </Part>

          <Part id="credits" title="Tools and AI we used" line="Everything that we did not write ourselves, with what it does here.">
            <div className="mb-8 grid max-w-3xl gap-4 rounded-2xl bg-soft p-5 sm:grid-cols-2">
              <div><h3 className="font-semibold">What our team did</h3><p className="mt-1 text-sm text-muted">Chose the problem and the users, and decided the roles and the planning rules.</p><ul className="mt-2 grid gap-1 text-sm text-muted"><li>Irfanul Amin Maruf, captain: backend and frontend</li><li>Kazi Mirajul Islam: UI and UX design</li><li>Farhad Uddin Sami: testing, also on an Android phone</li></ul></div>
              <div><h3 className="font-semibold">What we used Claude Code for</h3><p className="mt-1 text-sm text-muted">Writing code, the tests and the invented sample, following our decisions.</p></div>
            </div>
            <div className="grid gap-x-12 gap-y-8 xl:grid-cols-2">
              {TOOLS.map((t) => <div key={t.group}><h3 className="mb-1 font-semibold">{t.group}</h3><dl className="divide-y">{t.rows.map(([name, use]) => <div key={name} className="py-2.5"><dt className="font-medium">{name}</dt><dd className="text-sm text-muted">{use}</dd></div>)}</dl></div>)}
            </div>
          </Part>

          <Part id="limits" title="Invented data and limits">
            <ul className="grid max-w-3xl gap-3">{LIMITS.map((l) => <li key={l} className="flex gap-3"><Info size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden /><span>{l}</span></li>)}</ul>
          </Part>
        </div>
      </div>
    </main>
  );
}
