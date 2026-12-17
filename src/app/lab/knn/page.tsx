import { LocalizedContent, LocalizedText } from "@/lib/localized-content";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { KnnLab } from "@/components/ClassifyLab/KnnLab";
import { ModeBadge } from "@/components/ModelCard";
import "../steps.css";
import "../regression/regression.css";
import "../classify.css";

export const metadata: Metadata = {
  title: "KNN Laboratory",
  description: "Drag a query point and watch k-nearest neighbours measure distances, pick the closest points and vote — and see why feature scaling and the choice of k matter.",
};

export default function KnnPage() {
  return <LocalizedContent><div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-computation"/></div>
    <div className="page-intro"><h1>Ask the neighbours.</h1><p>K-nearest neighbours keeps every training point and decides by asking the closest ones. Move the query, change k and the distance, and see what happens when one feature is measured in different units.</p></div>
    <KnnLab/>
    <div className="quiet-note" style={{ marginTop: 16 }}><strong><LocalizedText value="What is real here." zh="这里哪些内容是真实计算的。"/></strong> <LocalizedText value="Every distance, vote and coloured region is computed in your browser. Tests check the distance formulas, sorting, tie-breaking, distance weighting, that k = 1 memorises the training set, and that an unscaled feature lowers accuracy until the features are standardised." zh="所有距离、投票结果和着色决策区域均由浏览器实时计算。自动化测试会核验距离公式、排序与平票处理、距离加权机制，以及 k = 1 时模型对训练集的记忆能力；同时验证特征未标准化会降低准确率，而标准化可以改善这一问题。"/></div>
  </div></LocalizedContent>;
}
