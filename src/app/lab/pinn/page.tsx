import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formula } from "@/components/Formula";
import { ModeBadge } from "@/components/ModelCard";
import { PinnLab } from "@/components/PinnLab/PinnLab";
import { PinnFieldLab } from "@/components/PinnFieldLab/PinnFieldLab";
import { pinnFormulas, type PinnFormulaId } from "@/content/pinn-formulas";
import "../steps.css";
import "../regression/regression.css";
import "./pinn.css";
import "@/components/PinnFieldLab/PinnFieldLab.css";

export const metadata: Metadata = {
  title: "PINN Laboratory",
  description: "Train a 2D Poisson PINN with PDE residual and Dirichlet boundary constraints, then compare it with a 1D damped-oscillator experiment for extrapolation and inverse damping recovery.",
};

export default function PinnPage() {
  const formulas = Object.fromEntries(Object.entries(pinnFormulas).map(([id, f]) => [id, <Formula key={id} className="mlp-formula" latex={f.latex} label={f.label}/>])) as Record<PinnFormulaId, React.ReactNode>;
  return <div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-training"/></div>
    <div className="page-intro"><h1>Teach a network the equation, not just the data.</h1><p>Explore physics-informed learning through two numerical experiments: a 2D Poisson field with Dirichlet boundary conditions, and a 1D damped oscillator for extrapolation and inverse-parameter recovery.</p></div>
    <div className="page-intro" style={{ marginTop: 24 }}><h2>2D Poisson equation · spatial field PINN</h2><p>Inspect a neural solution field, PDE residual heatmap, sparse observations, collocation points, Dirichlet boundary errors and the separate data, PDE and boundary losses.</p></div>
    <PinnFieldLab/>
    <div className="page-intro" style={{ marginTop: 36 }}><h2>1D damped oscillator · extrapolation and inverse problem</h2><p>Compare a data-only network with a physics-informed network, then recover an unknown damping coefficient from observations.</p></div>
    <PinnLab formulas={formulas}/>
    <div className="quiet-note" style={{ marginTop: 16 }}><strong>Numerical scope.</strong> Both experiments use deterministic synthetic problems and browser-side Adam optimization. The 2D Poisson model propagates uₓ, uᵧ, uₓₓ and uᵧᵧ analytically through each layer; the 1D oscillator propagates u′ and u″. Parameter gradients are hand-coded and tested against finite differences. These examples demonstrate the mechanics of PINNs, not a field-calibrated geophysical solver.</div>
  </div>;
}
