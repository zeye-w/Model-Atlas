import { LocalizedContent, LocalizedText } from "@/lib/localized-content";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ModeBadge } from "@/components/ModelCard";
import { RbfSvmLab } from "@/components/RbfSvmLab/RbfSvmLab";
import "@/components/RbfSvmLab/rbf-svm.css";

export const metadata: Metadata = {
  title: "RBF-SVM Laboratory",
  description: "Train a real kernel support vector classifier in your browser. Explore support vectors, soft margins, Gaussian RBF kernels and nonlinear decision boundaries.",
};

export default function RbfSvmPage() {
  return <LocalizedContent><div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-training"/></div>
    <div className="page-intro">
      <h1>Draw a boundary through the kernel.</h1>
      <p>Train a soft-margin support vector classifier with Sequential Minimal Optimization. Change the dataset, C and gamma; inspect the support vectors, margin and held-out predictions.</p>
    </div>
    <RbfSvmLab/>
    <div className="quiet-note" style={{ marginTop: 16 }}><strong><LocalizedText value="What is real here." zh="这里哪些内容是真实计算的。"/></strong> <LocalizedText value="The browser computes the kernel matrix, optimises the dual variables with deterministic SMO updates, and evaluates the independent test split. The decision regions and margin contours are drawn from the resulting decision function — they are not pre-rendered illustrations." zh="浏览器会计算核矩阵，使用确定性的 SMO 更新优化对偶变量，并在独立测试集上评估模型。决策区域和间隔等值线均由最终决策函数实时绘制，并非预先制作的示意图。"/></div>
  </div></LocalizedContent>;
}
