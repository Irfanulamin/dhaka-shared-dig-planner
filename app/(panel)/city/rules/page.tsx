import type { Metadata } from "next";
import { RulesPage } from "@/components/panel/admin";

export const metadata: Metadata = { title: "Rules" };
export default function Page() { return <RulesPage />; }
