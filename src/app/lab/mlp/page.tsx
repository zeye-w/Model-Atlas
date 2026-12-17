import { LocalizedContent, LocalizedText } from "@/lib/localized-content";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formula } from "@/components/Formula";
import { ModeBadge } from "@/components/ModelCard";
import { MlpLab } from "@/components/MlpLab/MlpLab";
import { mlpPhaseText } from "@/content/mlp-phases";
import "../steps.css";
import "./mlp.css";

export const metadata: Metadata = {
  title: "MLP Laboratory",
  description: "Watch a forward pass, backpropagation and a gradient-descent update move through a small neural network, with every value computed in your browser.",
};

export default function MlpPage() {
  return <LocalizedContent><div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-training"/></div>
    <div className="page-intro"><h1>Inside one training step.</h1><p>A small network learns the XOR pattern. Step through how a single example flows forward, how its error flows back layer by layer, and how every weight moves — then add layers and change the activation to see gradients vanish.</p></div>
    <MlpLab
      phaseFormulas={Object.fromEntries(Object.entries(mlpPhaseText).map(([key, t]) => [key, <Formula key={key} className="mlp-formula" latex={t.latex} label={key}/>]))}
      phaseSummaries={Object.fromEntries(Object.entries(mlpPhaseText).map(([key, t]) => [key, t.summary]))}
    />
    <div className="quiet-note" style={{ marginTop: 16 }}><strong><LocalizedText value="What is real here." zh="这里哪些内容是真实计算的。"/></strong> <LocalizedText value="Every value, gradient and update is computed in your browser by the same code that the tests check against finite differences. Only the timing and the moving dashes are illustration." zh="所有数值、梯度和参数更新均由浏览器中的实际代码计算，并通过有限差分测试进行校验。只有动画时序和移动虚线用于视觉示意。"/></div>
  </div></LocalizedContent>;
}
