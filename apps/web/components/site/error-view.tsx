"use client";
import Link from "next/link";
import { useEffect, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PipeBroke } from "./broken-road";
import { ProblemPage } from "./problem-page";

/** What somebody sees when a page breaks. The technical text stays in the console, only its number is shown. */
export function ErrorView({ error, retry, home, inside }: { error: unknown; retry: () => void; home: { href: string; name: string }; inside?: boolean }) {
  const [busy, start] = useTransition();
  useEffect(() => { console.error(error); }, [error]);
  const code = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : "";
  return (
    <ProblemPage inside={inside} title="Something broke on our side" picture={<PipeBroke />}
      actions={<><Button kind="primary" className="h-12 px-6 text-base" aria-disabled={busy} onClick={() => { if (!busy) start(() => retry()); }}>Try again</Button><Button asChild className="h-12 px-6 text-base"><Link href={home.href}>{home.name}</Link></Button></>}>
      <p>This page could not load. What you saved before is safe.</p>
      {code ? <p className="text-sm">Error number <span className="font-medium text-foreground tabular-nums select-all">{code}</span></p> : null}
    </ProblemPage>
  );
}
