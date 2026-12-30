import type { Metadata } from "next";
import { AuditLog } from "@/components/panel/settings";

export const metadata: Metadata = { title: "Change log" };
export default function Page() { return <AuditLog />; }
