import type { Metadata } from "next";
import { Requests } from "@/components/panel/admin-requests";

export const metadata: Metadata = { title: "Requests to join" };
export default function Page() { return <Requests />; }
