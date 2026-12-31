import type { Metadata } from "next";
import { MyRoadworks } from "@/components/panel/agency";

export const metadata: Metadata = { title: "My roadworks" };
export default function Page() { return <MyRoadworks />; }
