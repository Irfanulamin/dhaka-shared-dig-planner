import type { Metadata } from "next";
import { Users } from "@/components/panel/settings";

export const metadata: Metadata = { title: "Users" };
export default function Page() { return <Users />; }
