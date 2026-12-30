import type { Metadata } from "next";
import { AuditLog } from "@/components/panel/admin";

export const metadata: Metadata = { title: "Change log" };
export default function Page() { return <AuditLog />; }
