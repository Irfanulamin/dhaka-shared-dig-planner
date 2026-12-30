import type { Metadata } from "next";

export const metadata: Metadata = { title: "How it works" };

const PARTS = [
  ["What it does", "Agencies put their planned digs on one map. The planner finds digs that clash and suggests one shared dig. The city decides. Anyone can see why a road is closed and until when."],
  ["All of Bangladesh", "The planner covers nine cities: Dhaka, Chattogram, Sylhet, Rajshahi, Khulna, Barishal, Rangpur, Mymensingh and Cox's Bazar. Agencies that work in many cities see all their digs in one list. Each city or municipality decides only about its own roads. More cities can be added the same way."],
  ["Three roles, one dig", "An agency plans a dig, community groups say what people need, and the city decides. Every dig shows whose turn it is. After the repair, the community checks the road before the city closes the dig."],
  ["Goal", "UN Sustainable Development Goal 17, target 17.17: public, public-private and civil society partnerships."],
  ["State of this version", "This is a design preview. It has no server, no sign-in check and no AI yet. Changes stay on your device only, so two people do not see each other's changes."],
  ["Simulated data", "Every dig, date, person and note is invented. The agency names belong to true organisations, but none of them supplied data or took part. Which agency works in which city is simplified."],
] as const;
const LIMITS = [
  "The slowdown is estimated from closed lanes. It is not live traffic.",
  "Savings use an assumed repair rate and handover time.",
  "The planner cannot see a dig that nobody files.",
];

export default function Docs() {
  return (
    <main className="mx-auto min-h-svh max-w-3xl px-5 pt-28 pb-20">
      <h1 className="text-[clamp(1.875rem,1.4rem+2vw,2.75rem)] leading-tight font-semibold tracking-tight">How the planner works</h1>
      <p className="mt-2 text-muted">What it does, what is simulated and what is still missing.</p>
      {PARTS.map(([title, text]) => <section key={title} className="mt-9"><h2 className="text-xl font-semibold">{title}</h2><p className="mt-2 leading-relaxed">{text}</p></section>)}
      <section className="mt-9"><h2 className="text-xl font-semibold">Limits</h2><ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul></section>
      <section className="mt-9"><h2 className="text-xl font-semibold">Made with</h2><p className="mt-2 leading-relaxed">Next.js, React, Tailwind CSS, Radix UI, Motion, MapLibre GL, React Hook Form, Zod, Zustand, SWR, Phosphor Icons and the font Onest. The map comes from OpenFreeMap with OpenStreetMap data. Claude Code wrote most of the code of this preview.</p></section>
    </main>
  );
}
