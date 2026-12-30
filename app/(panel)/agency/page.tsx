import type { Metadata } from "next";
import { MyDigs } from "@/components/panel/agency";

export const metadata: Metadata = { title: "My digs" };
export default function Page() { return <MyDigs />; }
