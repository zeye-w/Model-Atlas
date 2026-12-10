import type { Metadata } from "next";
import { SeismicInversionPageContent } from "@/components/pages/SeismicInversionPageContent";
import "./seismic-inversion.css";

export const metadata: Metadata = {
  title: "2D Seismic Modelling & Inversion",
  description: "Explore heterogeneous acoustic finite-difference modelling, multi-shot gathers and adjoint-state velocity inversion.",
};

export default function SeismicInversionPage() {
  return <SeismicInversionPageContent/>;
}
