import type { Metadata } from "next";
import { DocsView } from "@/components/site/docs-view";

export const metadata: Metadata = { title: "How it works", description: "What Oligoli does, how to try it, how it is built, which tools and AI it uses, and what it cannot do." };
export default function Page() { return <DocsView />; }
