import { LocalizedContent } from "@/lib/localized-content";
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
    <div className="quiet-note" style={{ marginTop: 16 }}><strong>What is real here.</strong> The browser computes the kernel matrix, optimises the dual variables with deterministic SMO updates, and evaluates the independent test split. The decision regions and margin contours are drawn from the resulting decision function — they are not pre-rendered illustrations.</div>
  </div></LocalizedContent>;
}
