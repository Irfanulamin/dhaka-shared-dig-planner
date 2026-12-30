import type { Metadata } from "next";
import { NgoDigs } from "@/components/panel/ngo";

export const metadata: Metadata = { title: "Digs to review" };
export default function Page() { return <NgoDigs />; }
