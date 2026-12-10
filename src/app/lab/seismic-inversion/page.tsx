import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ModeBadge } from "@/components/ModelCard";
import { SeismicInversionLab } from "@/components/SeismicInversionLab/SeismicInversionLab";
import "./seismic-inversion.css";

export const metadata: Metadata = {
  title: "2D Seismic Modelling & Inversion",
  description: "Explore heterogeneous acoustic finite-difference modelling, multi-shot gathers and adjoint-state velocity inversion.",
};

export default function SeismicInversionPage() {
  return <div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-computation"/></div>
    <div className="page-intro">
      <h1>Seismic modelling & inversion</h1>
      <p>Move from a known synthetic subsurface model to a recovered velocity estimate. Inspect the forward physics, acquisition geometry, shot gathers, adjoint gradient and data-misfit reduction.</p>
    </div>
    <SeismicInversionLab/>
  </div>;
}
