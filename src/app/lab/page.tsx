import type { Metadata } from "next";
import { LabIndexPageContent } from "@/components/pages/LabIndexPageContent";

export const metadata: Metadata = { title: "Laboratory" };

export default function LabIndexPage() {
  return <LabIndexPageContent/>;
}
