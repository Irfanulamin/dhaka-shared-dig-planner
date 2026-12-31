import type { Metadata } from "next";
import { preconnect, preload } from "react-dom";
import { Explorer } from "@/components/site/explorer";

export const metadata: Metadata = { title: "Live map" };
export default function MapPage() {
  // The browser fetches these together with the page, not one after another once the scripts run.
  preconnect("https://tiles.openfreemap.org", { crossOrigin: "anonymous" });
  preload("/atlas.json", { as: "fetch", crossOrigin: "anonymous" });
  return <Explorer />;
}
