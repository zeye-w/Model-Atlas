import { LocalizedContent, LocalizedText } from "@/lib/localized-content";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ModeBadge } from "@/components/ModelCard";
import { RegressionLab } from "@/components/RegressionLab/RegressionLab";
import "./regression.css";

export const metadata: Metadata = {
  title: "Regression Laboratory",
  description: "Train AdaBoost, Gradient Boosting, Random Forest, CatBoost-style boosting and an RBF network on the same data in your browser, replay how each fit is built and compare their errors.",
};

export default function RegressionLabPage() {
  return <LocalizedContent><div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> Laboratory</Link><ModeBadge mode="live-training"/></div>
    <div className="page-intro"><h1>Five ways to fit a curve.</h1><p>Boosting, bagging and a radial basis function network learn the same noisy one-dimensional function. Replay each model as it grows, see what every round adds, and compare their errors on held-out points.</p></div>
    <RegressionLab/>
    <div className="quiet-note" style={{ marginTop: 16 }}><strong><LocalizedText value="What is real here." zh="这里哪些内容是真实计算的。"/></strong> <LocalizedText value="All five algorithms are implemented in this site’s code and train in your browser on seeded data; the tests check tree fitting, residual updates, AdaBoost.R2 weights, the ridge solution and that every model beats predicting the mean. They are compact teaching implementations, not the scikit-learn or CatBoost libraries — each panel says what is simplified." zh="五种算法均由本网站代码实现，并在浏览器中使用固定随机种子的数据进行训练。自动化测试会核验决策树拟合、残差更新、AdaBoost.R2 权重、岭回归解，以及各模型是否优于直接预测均值的基线。这些是精简的教学实现，并非 scikit-learn 或 CatBoost 官方库；各面板会说明具体简化之处。"/></div>
  </div></LocalizedContent>;
}
