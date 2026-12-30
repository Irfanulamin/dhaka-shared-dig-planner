import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  return (
    <main className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-2 px-5">
      <h1 className="text-3xl font-semibold">This page does not exist</h1>
      <p className="text-muted">The link may be old or mistyped.</p>
      <Button asChild kind="primary" className="mt-3"><Link href="/map">Open the map</Link></Button>
    </main>
  );
}
