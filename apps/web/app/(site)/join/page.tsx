import type { Metadata } from "next";
import { JoinView } from "@/components/site/join-view";

export const metadata: Metadata = { title: "Ask to join" };
export default function Page() { return <JoinView />; }
