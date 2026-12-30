import type { Metadata } from "next";
import { AskView } from "@/components/site/ask-view";

export const metadata: Metadata = { title: "Ask the AI about a road" };
export default function Ask() { return <AskView />; }
