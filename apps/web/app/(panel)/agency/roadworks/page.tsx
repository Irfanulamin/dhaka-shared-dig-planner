import type { Metadata } from "next";
import { MyDigs } from "@/components/panel/agency";

export const metadata: Metadata = { title: "My roadworks" };
export default function Page() { return <MyDigs />; }
