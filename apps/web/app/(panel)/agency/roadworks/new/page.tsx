import type { Metadata } from "next";
import { NewRoadwork } from "@/components/panel/new-roadwork";

export const metadata: Metadata = { title: "Plan a roadwork" };
export default function Page() { return <NewRoadwork />; }
