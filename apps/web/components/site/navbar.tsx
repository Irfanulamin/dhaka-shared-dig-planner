"use client";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { FrontBar } from "./front-bar";

const DESK = { agency: "/agency", city: "/city", admin: "/admin" };
const LINKS = [["/map", "Live map"], ["/ask", "Ask OG"], ["/docs", "How it works"], ["/join", "For agencies"]] as const;

/** One bar for the front page and every other public page. */
export function Navbar() {
  const path = usePathname();
  const role = useStore((s) => s.me?.role);
  return <FrontBar links={LINKS} path={path} door={role ? DESK[role] : "/login"} name={role ? "My desk" : "Sign in"} />;
}
