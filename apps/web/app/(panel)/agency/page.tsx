import type { Metadata } from "next";
import { AgencyOverview } from "@/components/panel/agency";

export const metadata: Metadata = { title: "Overview" };
export default function Page() { return <AgencyOverview />; }
