import type { Metadata } from "next";
import { Orgs } from "@/components/panel/settings";

export const metadata: Metadata = { title: "Organisations" };
export default function Page() { return <Orgs />; }
