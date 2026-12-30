import type { Metadata } from "next";
import { NewDig } from "@/components/panel/new-dig";

export const metadata: Metadata = { title: "Plan a dig" };
export default function Page() { return <NewDig />; }
