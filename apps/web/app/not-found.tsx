import type { Metadata } from "next";
import Link from "next/link";
import { RoadEnds } from "@/components/site/broken-road";
import { Navbar } from "@/components/site/navbar";
import { ProblemPage } from "@/components/site/problem-page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="overflow-x-clip">
      <Navbar />
      <ProblemPage title="This road ends here" picture={<RoadEnds />}
        actions={<><Button asChild kind="primary" className="h-12 px-6 text-base"><Link href="/map">Open the live map</Link></Button><Button asChild className="h-12 px-6 text-base"><Link href="/">Go to the front page</Link></Button></>}>
        <p>The page you are looking for does not exist. The link may be old or mistyped.</p>
      </ProblemPage>
    </div>
  );
}
