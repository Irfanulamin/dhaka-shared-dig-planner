import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight" });

export const metadata: Metadata = {
  title: { default: "Oligoli, the shared roadwork planner of Bangladesh", template: "%s, Oligoli" },
  description: "Roadworks in the cities of Bangladesh, on one map, so agencies share one cut.",
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  applicationName: "Oligoli",
  appleWebApp: { capable: true, title: "Oligoli", statusBarStyle: "default" },
};
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={interTight.variable}><body><Providers>{children}</Providers></body></html>;
}
