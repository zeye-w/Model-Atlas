import type { Metadata } from "next";
import { ResearchPageContent } from "@/components/pages/ResearchPageContent";

export const metadata: Metadata = { title: "Research References" };

export default function ResearchPage() {
  return <ResearchPageContent/>;
}
