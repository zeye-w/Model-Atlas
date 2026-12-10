import type { Metadata } from "next";
import { LearnPageContent } from "@/components/pages/LearnPageContent";

export const metadata: Metadata = { title: "Learning Paths" };

export default function LearnPage() {
  return <LearnPageContent/>;
}
