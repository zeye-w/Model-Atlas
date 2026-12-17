import { models } from "../content/models";
import type { Language } from "./i18n";

const titles: Record<string, readonly [string, string]> = {
  "/": ["Model Atlas — Interactive AI Research", "Model Atlas — 交互式人工智能研究"],
  "/atlas": ["Algorithm Atlas", "算法图谱"],
  "/models": ["Model Library", "模型库"],
  "/lab": ["Laboratory", "实验室"],
  "/compare": ["Model Comparison", "模型对比"],
  "/research": ["Research References", "研究文献"],
  "/learn": ["Learning Paths", "学习路径"],
  "/lab/linear-regression": ["Linear Regression Lab", "线性回归实验室"],
  "/lab/knn": ["KNN Laboratory", "K 近邻实验室"],
  "/lab/decision-tree": ["Decision Tree Laboratory", "决策树实验室"],
  "/lab/mlp": ["MLP Laboratory", "多层感知机实验室"],
  "/lab/cnn": ["CNN Interactive Laboratory", "卷积神经网络实验室"],
  "/lab/attention": ["Attention Laboratory", "注意力机制实验室"],
  "/lab/pinn": ["PINN Laboratory", "物理信息神经网络实验室"],
  "/lab/regression": ["Regression Laboratory", "集成回归实验室"],
  "/lab/rbf-svm": ["RBF-SVM Laboratory", "RBF-SVM 实验室"],
  "/lab/seismic-inversion": ["2D Seismic Modelling & Inversion", "二维地震正演与反演"],
};

export function localizedPageTitle(pathname: string, language: Language): string | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  const index = language === "zh" ? 1 : 0;
  const title = titles[path]?.[index];
  if (title) return path === "/" ? title : title + " | Model Atlas";
  const model = models.find((entry) => path === "/models/" + entry.slug);
  return model ? (language === "zh" ? model.chineseName : model.name) + " | Model Atlas" : undefined;
}
