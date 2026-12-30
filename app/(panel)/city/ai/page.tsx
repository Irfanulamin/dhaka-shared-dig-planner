import type { Metadata } from "next";
import { AiPage } from "@/components/panel/settings";

export const metadata: Metadata = { title: "AI suggestions" };
export default function Page() { return <AiPage />; }
