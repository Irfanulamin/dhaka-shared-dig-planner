import { Barricade, Browser, Buildings, ChatCircleDots, CheckCircle, Database, Eyeglasses, FlagCheckered, HardDrives, Handshake, ListMagnifyingGlass, MagnifyingGlass, MapTrifold, NotePencil, CalendarBlank, CalendarDots, Path, Quotes, Robot, Scales, Users } from "@phosphor-icons/react/ssr";
import { Fragment, type ReactNode } from "react";
import { Arrow, Box, Diagram, type By } from "./diagram";

/** From the browser to the database: every part that runs, and what it talks to. */
export const BuildDiagram = () => (
  <Diagram label="What runs where" who={["person", "code", "ai", "service"]}>
    <Box by="person" icon={Users} title="Visitors, agencies, city officers and super admins" line="On a phone or a computer. The site can be installed like an app." className="mx-auto max-w-md" />
    <Arrow text="HTTPS, one address for everything" />
    <div className="grid gap-x-4 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div>
        <Box by="code" icon={Browser} title="Website" line="Next.js and React on Vercel in Singapore. It keeps the last roadworks on the device for times without internet." className="lg:min-h-28" />
        <Arrow text="map pictures" />
        <Box by="service" icon={MapTrifold} title="Map" line="OpenFreeMap, with CARTO as backup. The data comes from OpenStreetMap." />
      </div>
      <div>
        <Box by="code" icon={HardDrives} title="Server, under /api/v1" line="FastAPI in Python, also on Vercel in Singapore. It checks who asks, applies the planning rules and writes the change log. Only the server holds the keys." className="lg:min-h-28" />
        <Arrow text="only the server talks to these" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Box by="service" icon={Database} title="Supabase" line="PostgreSQL with vector search, and the sign-in." />
          <Box by="ai" icon={Robot} title="AI models" line="Gemini first, then gpt-oss on Groq and on Cloudflare." />
          <Box by="service" icon={MagnifyingGlass} title="Barikoi" line="Finds places in Bangladesh by name." />
        </div>
      </div>
    </div>
  </Diagram>
);

const LIFE = [
  { icon: NotePencil, title: "Draft", line: "The city does not see it yet.", next: "agency sends it" },
  { icon: Eyeglasses, title: "In review", line: "The city office checks it.", next: "city approves" },
  { icon: CalendarBlank, title: "Approved", line: "Everybody sees it on the map.", next: "agency starts" },
  { icon: Barricade, title: "Working", line: "The road is open.", next: "agency repairs" },
  { icon: CheckCircle, title: "Restored", line: "The city checks the repair.", next: "city accepts" },
  { icon: FlagCheckered, title: "Closed", line: "It stays on the map as finished." },
];
const TURNS = [
  ["The city says no", "In review becomes rejected, always with a reason."],
  ["The agency stops", "It can cancel until the work has started."],
  ["A delay breaks a limit", "An approved roadwork goes back to review."],
  ["The repair is bad", "The city sends the crew back to work, with a reason."],
];
/** The six steps of a roadwork, and who moves it on. */
export const LifeDiagram = () => (
  <Diagram label="The life of a roadwork" who={["code"]}>
    <ol className="grid lg:grid-cols-6 lg:gap-x-3">
      {LIFE.map((s) => <li key={s.title} className="flex flex-col"><Box by="code" icon={s.icon} title={s.title} line={s.line} className="flex-1 lg:min-h-29 lg:flex-col lg:gap-1.5" />{s.next ? <Arrow side text={s.next} className="lg:min-h-12 lg:pt-2" /> : <span className="max-lg:hidden lg:min-h-12" />}</li>)}
    </ol>
    <dl className="mt-6 grid gap-x-8 gap-y-3 border-t pt-5 sm:grid-cols-2">{TURNS.map(([name, line]) => <div key={name}><dt className="font-medium">{name}</dt><dd className="text-sm text-muted">{line}</dd></div>)}</dl>
  </Diagram>
);

/** How two plans become one roadwork. */
export const SharedDiagram = () => (
  <Diagram label="From two plans to one roadwork" who={["person", "code"]}>
    <div className="mx-auto max-w-2xl">
      <div className="grid grid-cols-2 gap-3"><Box by="person" icon={NotePencil} title="Agency A plans a roadwork" /><Box by="person" icon={NotePencil} title="Agency B plans one too" /></div>
      <Arrow />
      <Box by="code" icon={ListMagnifyingGlass} title="Fixed rules compare the two" line="They clash when the lines are at most 20 m apart and fewer than 180 days lie between them. 50 m or more on the same stretch is a high clash." />
      <Arrow text="an agency or the city suggests one shared roadwork" />
      <Box by="code" icon={CalendarDots} title="The server tries every start week" line="It drops weeks that break a limit or fall into the monsoon or a holiday, and keeps the best three. The deepest pipe goes in first." />
      <Arrow text="the other agency stays hidden until both say yes" />
      <div className="grid grid-cols-2 gap-3"><Box by="person" icon={Handshake} title="Agency A says yes" /><Box by="person" icon={Handshake} title="Agency B says yes" /></div>
      <Arrow text="now both see the whole plan" />
      <Box by="person" icon={Buildings} title="The city officer approves" line="Both roadworks get their new dates in one step." />
      <Arrow />
      <Box by="code" icon={Path} title="One shared roadwork on the public map" />
    </div>
  </Diagram>
);

const MODELS: { title: string; line: string; by: By }[] = [
  { title: "Gemini", line: "gemini-3.5-flash-lite", by: "ai" }, { title: "Groq", line: "gpt-oss-120b", by: "ai" }, { title: "Cloudflare", line: "gpt-oss-120b", by: "ai" }, { title: "Fixed rules", line: "Simple advice, or the matching roadworks", by: "code" },
];
/** What happens between a question and an answer. */
export const AiDiagram = () => (
  <Diagram label="From a question to an answer" who={["person", "code", "ai"]}>
    <Box by="person" icon={ChatCircleDots} title="Somebody asks" line="A visitor asks OG, or a city officer asks what could go wrong with a roadwork." className="mx-auto max-w-2xl" />
    <Arrow />
    <Box by="code" icon={ListMagnifyingGlass} title="Our code collects the facts" line="It finds the roadworks by name, place and road, and up to a few pieces of the rules library by meaning and by words. The model sees nothing else and has no tools." className="mx-auto max-w-2xl" />
    <Arrow />
    <div className="grid items-stretch lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">{MODELS.map((m, i): ReactNode => <Fragment key={m.title}>{i ? <Arrow side text="if it fails" /> : null}<Box by={m.by} icon={m.by === "ai" ? Robot : Scales} title={m.title} line={<span className="break-words">{m.line}</span>} /></Fragment>)}</div>
    <Arrow />
    <Box by="code" icon={Quotes} title="Our code checks the answer" line="It must have the right shape. A source that was not in the facts is removed, and what has no source left is dropped. The AI can never call a roadwork fine that the fixed rules hold back." className="mx-auto max-w-2xl" />
    <Arrow />
    <Box by="person" icon={Users} title="A person reads it and decides" line="The AI cannot change a date, a status or an account." className="mx-auto max-w-2xl" />
  </Diagram>
);

const TABLES = [
  { group: "People", rows: [["organisations", "name, type, districts, logo"], ["people", "one organisation, one role, a picture"], ["logins", "links a person to the sign-in"], ["requests", "who asks to join"]] },
  { group: "Roadworks", rows: [["roadworks", "one organisation, line, dates, status"], ["roadwork_steps", "what happened to one roadwork"], ["notes", "what one road needs"], ["delays", "old and new end of one roadwork"], ["photos", "before and after one roadwork"], ["merges", "up to three weeks for sharing"], ["merge_members", "joins merges and roadworks, with each answer"]] },
  { group: "AI and rules", rows: [["documents", "published rules and reports"], ["pieces", "parts of one document, with a vector"], ["ai_answers", "every answer, its sources and the human decision"], ["settings", "the rules, and the AI switch"], ["audit", "the change log"], ["limits", "how often somebody asked"]] },
];
/** Every table of the database, in three groups. */
export const DataTables = () => (
  <div className="grid gap-x-10 gap-y-8 lg:grid-cols-3">
    {TABLES.map((t) => <div key={t.group}><h3 className="mb-1 font-semibold">{t.group}</h3><dl className="divide-y">{t.rows.map(([name, line]) => <div key={name} className="py-2"><dt className="font-mono text-[0.8125rem]">{name}</dt><dd className="text-sm text-muted">{line}</dd></div>)}</dl></div>)}
  </div>
);
