import { LocalizedContent, LocalizedText } from "@/lib/localized-content";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formula } from "@/components/Formula";
import { ModeBadge } from "@/components/ModelCard";
import { PinnLab } from "@/components/PinnLab/PinnLab";
import { PinnFieldLab } from "@/components/PinnFieldLab/PinnFieldLab";
import { AcousticWaveLab } from "@/components/AcousticWaveLab/AcousticWaveLab";
import { pinnFormulas, type PinnFormulaId } from "@/content/pinn-formulas";
import "../steps.css";
import "../regression/regression.css";
import "./pinn.css";
import "@/components/PinnFieldLab/PinnFieldLab.css";
import "@/components/AcousticWaveLab/AcousticWaveLab.css";

export const metadata: Metadata = {
  title: "PINN Laboratory",
  description: "Explore a source-driven 2D acoustic-wave PINN against an FDTD reference, a 2D Poisson field PINN, and a 1D damped-oscillator inverse problem.",
};

export default function PinnPage() {
  const formulas = Object.fromEntries(Object.entries(pinnFormulas).map(([id, f]) => [id, <Formula key={id} className="mlp-formula" latex={f.latex} label={f.label}/>])) as Record<PinnFormulaId, React.ReactNode>;
  return <LocalizedContent><div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-training"/></div>
    <div className="page-intro"><h1>Teach a network the equation, not just the data.</h1><p>Move from a static PDE field to a time-dependent acoustic wavefield, then compare the mechanics with a 1D inverse problem.</p></div>
    <div className="page-intro" style={{ marginTop: 24 }}><h2>2D acoustic wave equation · spatiotemporal PINN</h2><p>Generate a reference wavefield with finite differences, train a three-input PINN, and inspect wave propagation, source forcing, sponge damping and the composite physics loss.</p></div>
    <AcousticWaveLab/>
    <div className="page-intro" style={{ marginTop: 24 }}><h2>2D Poisson equation · spatial field PINN</h2><p>Inspect a neural solution field, PDE residual heatmap, sparse observations, collocation points, Dirichlet boundary errors and the separate data, PDE and boundary losses.</p></div>
    <PinnFieldLab/>
    <div className="page-intro" style={{ marginTop: 36 }}><h2>1D damped oscillator · extrapolation and inverse problem</h2><p>Compare a data-only network with a physics-informed network, then recover an unknown damping coefficient from observations.</p></div>
    <PinnLab formulas={formulas}/>
    <div className="quiet-note" style={{ marginTop: 16 }}><strong><LocalizedText value="Numerical scope." zh="数值实验范围："/></strong> <LocalizedText value="The acoustic example uses a homogeneous constant-velocity medium, a Ricker source and a quadratic sponge layer; its independent reference is a second-order finite-difference simulation, not a field dataset. The Poisson and oscillator experiments remain available below. Derivative propagation and parameter gradients are hand-coded and checked against finite differences. These examples demonstrate PINN mechanics, not a production seismic solver." zh="声学示例采用均匀常速度介质、Ricker 子波震源和二次海绵吸收层；独立参考解由二阶有限差分模拟生成，并非野外实测数据。下方还提供 Poisson 方程和振子反问题实验。导数传播与参数梯度采用手工实现，并通过有限差分进行核验。这些示例用于展示 PINN 的基本机制，并非生产级地震数值求解器。"/></div>
  </div></LocalizedContent>;
}
