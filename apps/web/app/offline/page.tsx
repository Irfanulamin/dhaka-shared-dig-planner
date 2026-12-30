import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "No internet" };

export default function Offline() {
  return (
    <main className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-2 px-5">
      <Logo className="mb-3 size-14" />
      <h1 className="text-3xl font-semibold">This page is not on your phone yet</h1>
      <p className="text-muted">There is no internet right now. The map and the digs you had are still here.</p>
      {/* A plain link, because without internet the page has to load in full from the phone. */}
      <Button asChild kind="primary" className="mt-3"><a href="/map">Open the saved map</a></Button>
    </main>
  );
}
