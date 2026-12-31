import type { Metadata } from "next";
import { AllRoadworks } from "@/components/panel/city";

export const metadata: Metadata = { title: "All roadworks" };
export default function Page() { return <AllRoadworks />; }
