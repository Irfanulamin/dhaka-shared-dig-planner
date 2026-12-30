import type { Metadata } from "next";
import { TimeMap } from "@/components/panel/city";

export const metadata: Metadata = { title: "Map over time" };
export default function Page() { return <TimeMap role="admin" />; }
