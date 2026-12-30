import type { Metadata } from "next";
import { Clashes } from "@/components/panel/agency";

export const metadata: Metadata = { title: "Clashes" };
export default function Page() { return <Clashes />; }
