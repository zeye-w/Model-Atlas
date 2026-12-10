import type { Metadata } from "next";
import { AtlasPageContent } from "@/components/pages/AtlasPageContent";

export const metadata: Metadata = { title: "Algorithm Atlas" };

export default function AtlasPage() {
  return <AtlasPageContent/>;
}
