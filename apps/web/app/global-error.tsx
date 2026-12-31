"use client";
import "./globals.css";
import { useEffect } from "react";
import { PipeBroke } from "@/components/site/broken-road";
import { ProblemPage } from "@/components/site/problem-page";
import { Button } from "@/components/ui/button";

/** The last net, when even the frame around every page breaks. It uses nothing that could be broken too. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <html lang="en"><body>
      <title>Something broke, Oligoli</title>
      <ProblemPage title="Something broke on our side" picture={<PipeBroke />}
        actions={<><Button kind="primary" className="h-12 px-6 text-base" onClick={() => retry()}>Try again</Button><Button asChild className="h-12 px-6 text-base"><a href="/">Go to the front page</a></Button></>}>
        <p>Oligoli could not load. What you saved before is safe.</p>
      </ProblemPage>
    </body></html>
  );
}
