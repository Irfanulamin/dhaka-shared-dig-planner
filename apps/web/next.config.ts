import type { NextConfig } from "next";

// The keys stand once, in the main folder of the repository.
try { process.loadEnvFile("../../.env.local"); } catch { /* On Vercel they come from the project settings. */ }

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  /** Every deployment gets its own offline store. */
  env: { NEXT_PUBLIC_BUILD: process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "local" },
  // On Vercel the address itself sends /api/v1 to the Python service.
  rewrites: async () => (process.env.VERCEL ? [] : [{ source: "/api/v1/:path*", destination: "http://127.0.0.1:5000/api/v1/:path*" }]),
  // The live map took over the old page of each roadwork.
  redirects: async () => [
    { source: "/road/:id", destination: "/map?roadwork=:id", permanent: true },
  ],
  headers: async () => [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }],
};

export default config;
