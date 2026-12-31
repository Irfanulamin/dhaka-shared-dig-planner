"use client";
import { usePathname } from "next/navigation";
import { ErrorView } from "@/components/site/error-view";

/** The menu of the desk stays, so the other pages can still be opened. */
export default function PanelError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView inside error={error} retry={retry} home={{ href: `/${usePathname().split("/")[1]}`, name: "Go to the overview" }} />;
}
