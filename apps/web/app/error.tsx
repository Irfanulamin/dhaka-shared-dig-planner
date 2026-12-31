"use client";
import { ErrorView } from "@/components/site/error-view";
import { Navbar } from "@/components/site/navbar";

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return <div className="overflow-x-clip"><Navbar /><ErrorView error={error} retry={retry} home={{ href: "/map", name: "Open the live map" }} /></div>;
}
