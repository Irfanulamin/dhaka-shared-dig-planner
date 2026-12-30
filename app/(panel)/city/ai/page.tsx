import type { Metadata } from "next";
import { AiPage } from "@/components/panel/admin";

export const metadata: Metadata = { title: "AI suggestions" };
export default function Page() { return <AiPage />; }
