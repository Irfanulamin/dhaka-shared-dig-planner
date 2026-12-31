import type { Metadata } from "next";
import { MergeView } from "@/components/panel/merge-view";

export const metadata: Metadata = { title: "Shared roadwork" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <MergeView id={(await params).id} />;
}
