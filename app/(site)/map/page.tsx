import type { Metadata } from "next";
import { Explorer } from "@/components/site/explorer";

export const metadata: Metadata = { title: "Map" };
export default function MapPage() {
  return <Explorer />;
}
