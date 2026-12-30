import type { Metadata } from "next";
import { RulesPage } from "@/components/panel/settings";

export const metadata: Metadata = { title: "Rules" };
export default function Page() { return <RulesPage />; }
