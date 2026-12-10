import type { Metadata } from "next";
import { ComparePageContent } from "@/components/pages/ComparePageContent";

export const metadata: Metadata = { title: "Model Comparison" };

export default function ComparePage() {
  return <ComparePageContent/>;
}
