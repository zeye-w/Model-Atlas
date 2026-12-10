import type { Metadata } from "next";
import { ModelLibrary } from "@/components/ModelLibrary";
import { ModelsPageIntro } from "@/components/pages/ModelsPageIntro";

export const metadata: Metadata = { title: "Model Library" };

export default async function ModelsPage({ searchParams }: { searchParams: Promise<{ family?: string }> }) {
  const { family } = await searchParams;
  return <div className="page-wrap"><ModelsPageIntro/><ModelLibrary initialFamily={family}/></div>;
}
