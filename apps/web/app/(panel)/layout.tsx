import { cookies } from "next/headers";
import { Shell } from "@/components/panel/shell";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  return <Shell folded={(await cookies()).get("folded")?.value === "1"}>{children}</Shell>;
}
