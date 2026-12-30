import type { Metadata } from "next";
import { Queue } from "@/components/panel/city";

export const metadata: Metadata = { title: "Review queue" };
export default function Page() { return <Queue />; }
