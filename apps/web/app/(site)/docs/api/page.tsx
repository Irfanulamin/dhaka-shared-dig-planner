import type { Metadata } from "next";
import { ApiView } from "@/components/docs/api-view";

export const metadata: Metadata = { title: "The API" };
/** The bar floats over the page, so Scalar starts below it and keeps its own list there. */
export default function Page() {
  return <main className="min-h-svh pt-24" style={{ "--scalar-custom-header-height": "6rem" } as React.CSSProperties}><h1 className="sr-only">The API of Oligoli</h1><ApiView /></main>;
}
