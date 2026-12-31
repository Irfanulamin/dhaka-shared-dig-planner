import type { Metadata } from "next";
import { Profile } from "@/components/panel/profile";

export const metadata: Metadata = { title: "Your profile" };
export default function Page() { return <Profile />; }
