import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const onest = Onest({ subsets: ["latin"], variable: "--font-onest" });

export const metadata: Metadata = {
  title: { default: "Bangladesh Shared Dig Planner", template: "%s, Dig Planner" },
  description: "Road digs in the cities of Bangladesh, on one map, so agencies share one cut.",
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  applicationName: "Dig Planner",
  appleWebApp: { capable: true, title: "Dig Planner", statusBarStyle: "default" },
};
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#fafaf8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={onest.variable}><body><Providers>{children}</Providers></body></html>;
}
