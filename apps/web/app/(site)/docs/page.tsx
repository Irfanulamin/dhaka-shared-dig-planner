import type { Metadata } from "next";
import { DocsView } from "@/components/site/docs-view";

export const metadata: Metadata = { title: "How it works" };
export default function Page() { return <DocsView />; }
