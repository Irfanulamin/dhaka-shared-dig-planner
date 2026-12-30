import type { Metadata } from "next";
import { RoadView } from "@/components/site/road-view";
import { DIGS } from "@/lib/sample/data";
import { PUBLIC_STATUSES } from "@/lib/core/types";

type Props = { params: Promise<{ id: string }> };

export const generateStaticParams = () => DIGS.filter((d) => PUBLIC_STATUSES.includes(d.status)).map((d) => ({ id: d.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: DIGS.find((d) => d.id === id && PUBLIC_STATUSES.includes(d.status))?.road };
}

export default async function Road({ params }: Props) {
  return <RoadView id={(await params).id} />;
}
