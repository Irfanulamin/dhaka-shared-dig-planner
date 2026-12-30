import type { Metadata } from "next";
import { Orgs } from "@/components/panel/admin";

export const metadata: Metadata = { title: "Organisations" };
export default function Page() { return <Orgs />; }
