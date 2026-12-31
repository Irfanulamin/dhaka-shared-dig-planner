import type { Metadata } from "next";
import { PlanMap } from "@/components/panel/plan-map";

export const metadata: Metadata = { title: "Planning map" };
export default function Page() { return <PlanMap role="admin" />; }
