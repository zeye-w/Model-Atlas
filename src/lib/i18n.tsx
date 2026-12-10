"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "en" | "zh";

const messages = {
  en: {
    language: "Language",
    overview: "Overview",
    mainNavigation: "Main navigation",
    algorithmAtlas: "Algorithm Atlas",
    modelLibrary: "Model Library",
    laboratory: "Laboratory",
    compare: "Compare",
    research: "Research",
    learningPaths: "Learning Paths",
    searchModels: "Search models",
    sidebarDescription: "An open, research-oriented space to study how intelligent systems learn.",
    brandTagline: "How models learn",
    version: "Version",
    homeLink: "Model Atlas home",
    notFoundTitle: "That page isn’t in the atlas yet.",
    notFoundDescription: "Explore the curated library or return to the overview.",
    browseModels: "Browse models",
    viewGithub: "View on GitHub",
    openNavigation: "Open navigation",
    closeNavigation: "Close navigation",
    skipToContent: "Skip to content",
    footerCopyright: "© 2026 Model Atlas · An open research project",
    footerTagline: "Built for curiosity, grounded in mathematics.",
    homeTitleLead: "A clearer view of how",
    homeTitleEmphasis: "models",
    homeTitleTail: "learn.",
    homeDescription: "An open, research-focused space to discover architectures, unpack the mathematics, and run algorithms as reproducible experiments in your browser.",
    exploreModels: "Explore the models",
    liveExperiment: "Try a live experiment",
    curatedModels: "curated models",
    modelFamilies: "model families",
    liveLaboratories: "live laboratories",
    exploreFamilies: "Explore model families",
    familyIntro: "Move between foundational methods and modern neural architectures.",
    openAtlas: "Open the atlas",
    selectedModels: "Selected models",
    selectedModelsIntro: "Start with the ideas that shape how intelligent systems learn.",
    browseAll: "Browse all",
    featureTitle: "Don’t just read about it. Run it.",
    featureDescription: "Watch real gradient descent fit a line, inspect every update, and export a repeatable experiment record.",
    launchExperiment: "Launch first experiment",
    atlasTitle: "See the bigger picture.",
    atlasDescription: "Algorithms are not a single rigid family tree. This navigable overview groups models by their primary purpose; each model page also links to related approaches across families.",
    machineLearning: "Machine learning",
    atlasCenterSubtitle: "Architectures · objectives · methods",
    atlasFootnote: "Cross-family relationships are shown inside each model page. Categories are navigation aids: a CNN can also be part of a generative model, and PINNs commonly use an MLP backbone.",
    compareTitle: "Compare with context.",
    compareDescription: "Good comparisons control the dataset, splits, preprocessing and metrics. The first paired live experiments will arrive after the individual laboratories are validated.",
    compareKnnTitle: "KNN ↔ Decision Tree",
    compareKnnDescription: "Compare local neighborhoods and axis-aligned partitions on the same two-dimensional classification data.",
    understandKnn: "Understand KNN",
    compareRegressionTitle: "Linear Regression ↔ MLP",
    compareRegressionDescription: "Explore how nonlinear representation changes the fitted function under the same regression task.",
    startRegression: "Start with regression",
    compareNote: "Comparison runs are planned, not executable in Phase 1. No benchmark scores are displayed without matched experimental conditions.",
    researchTitle: "Follow the source.",
    researchDescription: "Browse original and foundational references associated with each curated model. These links provide a starting point for deeper reading, not an exhaustive bibliography.",
    openReference: "Open reference",
    externalSource: "External source",
    learnTitle: "Learn in connected layers.",
    learnDescription: "A research-oriented sequence from the mathematics of optimization to the architectures used in modern AI and scientific computing.",
    learnNote: "This is a curriculum outline for Phase 1; full lessons and progress tracking are planned for later releases.",
    learnMath: "Mathematical foundations",
    learnMathDescription: "Vectors, derivatives, loss functions, and optimization.",
    learnClassical: "Classical machine learning",
    learnClassicalDescription: "Regression, distance-based prediction, and decision trees.",
    learnNeural: "Neural network mechanics",
    learnNeuralDescription: "Layers, activations, gradient descent, and backpropagation.",
    learnModern: "Modern architectures",
    learnModernDescription: "Convolution, attention, generative modeling, and multimodality.",
    learnScientific: "Scientific machine learning",
    learnScientificDescription: "Physics-informed training, inverse problems, and operator learning.",
    labIndexTitle: "Ideas become experiments here.",
    labIndexDescription: "Every live lab exposes its execution mode, datasets, parameters and numerical results. We ship fully verifiable experiences incrementally.",
    openLab: "Open",
    comingNext: "Coming next",
    modelsTitle: "A field guide to machine learning.",
    modelsDescription: "Discover fundamental algorithms, neural architectures and scientific models. Every entry connects the intuition, mathematics, architecture and research literature.",
    all: "All",
    searchPlaceholder: "Search models, methods, tasks…",
    filterByFamily: "Filter by family",
    showing: "Showing",
    of: "of",
    modelsCount: "models",
    noModels: "No models match this search. Try a different family or keyword.",
    levelFoundation: "Foundation",
    levelIntermediate: "Intermediate",
    levelAdvanced: "Advanced",
    modeLiveTraining: "Live training",
    modeLiveCompute: "Live compute",
    modeTrace: "Trace replay",
    modePlanned: "Lab planned",
    labTitleLinear: "Linear Regression",
    labDescLinear: "Run gradient descent in your browser with seeded synthetic data. Track every update and export a reproducible record.",
    labTitleKnn: "KNN laboratory",
    labDescKnn: "Drag a query point and follow one prediction: distances, the k nearest, the vote and the decision regions. Compare distances, k and feature scaling.",
    labTitleTree: "Decision tree laboratory",
    labDescTree: "Grow a classification tree one split at a time and see every threshold it tries, the impurity it removes, and how depth affects held-out accuracy.",
    labTitleMlp: "MLP laboratory",
    labDescMlp: "Watch one training step move through a network of up to three hidden layers: weighted sums, activations, softmax, backpropagated errors and the update. Switch tanh, sigmoid and ReLU to see gradients vanish.",
    labTitleCnn: "CNN laboratory",
    labDescCnn: "Inspect convolution windows, train a waveform classifier, and trace weight updates.",
    labTitleAttention: "Attention laboratory",
    labDescAttention: "Step through one attention head on your own sentence — embeddings, queries, keys, values, scores, softmax and the weighted sum — with hand-built and random heads.",
    labTitlePinn: "PINN laboratory",
    labDescPinn: "Train a source-driven 2D acoustic-wave PINN against an FDTD reference, inspect a 2D Poisson field, and explore a 1D inverse oscillator.",
    labTitleRegression: "Regression laboratory",
    labDescRegression: "Train AdaBoost, Gradient Boosting, Random Forest, CatBoost and an RBF network on the same data, replay how each fit is built, and compare their errors.",
    labTitleSvm: "RBF-SVM laboratory",
    labDescSvm: "Train a real kernel SVM with SMO, inspect support vectors and margins, compare linear and RBF kernels, and evaluate an independent test split.",
    familyClassical: "Classical ML",
    familyEnsemble: "Ensemble Learning",
    familyDeep: "Deep Learning",
    familyGenerative: "Generative AI",
    familyScientific: "Scientific ML",
    familyDescClassical: "The foundations of inference, decisions and optimization.",
    familyDescEnsemble: "Combine many simple models — by voting, averaging or boosting — into a strong one.",
    familyDescDeep: "From layers and convolution to contextual attention.",
    familyDescGenerative: "Understand the processes behind synthetic data.",
    familyDescScientific: "Bring equations and physical constraints into learning.",
    seismicBack: "Laboratory",
    seismicPageTitle: "Seismic modelling & inversion",
    seismicPageDescription: "Move from a known synthetic subsurface model to a recovered velocity estimate. Inspect the forward physics, acquisition geometry, shot gathers, adjoint gradient and data-misfit reduction.",
    seismicEyebrow: "LIVE GEOPHYSICAL COMPUTATION · 2D ACOUSTIC FWI",
    seismicIntroTitle: "Recover a subsurface velocity model from seismic shot gathers",
    seismicIntroDescription: "Generate synthetic multi-shot seismic records in a heterogeneous acoustic medium. Then use a discrete adjoint-state gradient to update the squared-velocity model and reduce the mismatch between observed and predicted gathers.",
    seismicEquationDescription: "Constant density · variable acoustic velocity · explicit finite differences · quadratic sponge boundary",
    seismicSolver: "Forward + inverse solver",
    seismicMetricMisfit: "Normalized data misfit",
    seismicMetricMisfitHint: "multi-shot least squares",
    seismicMetricReduction: "Misfit reduction",
    seismicMetricReductionHint: "relative to initial model",
    seismicMetricGradient: "Gradient RMS",
    seismicMetricGradientHint: "adjoint gradient · q = c²",
    seismicMetricStep: "Accepted step",
    seismicMetricStepHint: "iteration",
    seismicModelsTitle: "Subsurface velocity models",
    seismicModelsDescription: "Compare the synthetic truth, smooth starting model and current inversion result. Source crosses and receiver dots show the acquisition geometry.",
    seismicTrueModel: "Synthetic true model",
    seismicTrueModelSub: "used only to generate benchmark data",
    seismicInitialModel: "Initial velocity",
    seismicInitialModelSub: "smooth vertical-gradient starting model",
    seismicRecoveredModel: "Recovered velocity",
    seismicRecoveredModelSub: "current adjoint inversion estimate",
    seismicLowerVelocity: "Lower velocity",
    seismicHigherVelocity: "Higher velocity",
    seismicSurface: "surface",
    seismicDepth: "depth",
    seismicModelNote: "Velocity is expressed in normalized model units per second. The synthetic truth is displayed for educational validation; it would be unknown in a real field inversion.",
    seismicGatherTitle: "Multi-shot acquisition and shot gathers",
    seismicGatherDescription: "Each source generates a separate receiver-time record. Compare the target data, current forward prediction and their residual for the selected shot.",
    seismicShot: "Shot",
    seismicObserved: "Observed synthetic data",
    seismicObservedSub: "generated from the true velocity",
    seismicPredicted: "Predicted data",
    seismicPredictedSub: "current recovered velocity model",
    seismicResidual: "Data residual",
    seismicResidualSub: "predicted − observed",
    seismicReceiverPosition: "Receiver position →",
    seismicTimeDown: "Time increases downward",
    seismicShotLocations: "shot locations",
    seismicSurfaceReceivers: "surface receivers per shot",
    seismicConvergence: "Inversion convergence",
    seismicConvergenceDescription: "Normalized least-squares shot-gather misfit · logarithmic scale",
    seismicInitial: "Initial",
    seismicCurrent: "Current",
    seismicVelocityModel: "Velocity model",
    seismicLayeredLens: "Layered model + low-velocity lens",
    seismicDippingBlock: "Dipping interface + high-velocity block",
    seismicParameter: "Inversion parameter",
    seismicParameterDescription: "Squared velocity q = c² · bounded update · backtracking line search",
    seismicPause: "Pause inversion",
    seismicRun: "Run inversion",
    seismicRunAgain: "Run again",
    seismicStepOne: "Step 1",
    seismicReset: "Reset experiment",
    seismicIterations: "iterations",
    seismicMethod: "Numerical method and limitations",
    seismicMethodOne: "The forward solver uses a second-order time update and a five-point spatial Laplacian for the constant-density acoustic equation. The inversion computes a discrete adjoint gradient with respect to q = c², applies a lightly smoothed gradient, constrains velocity to a preset range and accepts updates only when the multi-shot data misfit decreases.",
    seismicMethodTwo: "This is a compact synthetic teaching experiment, not production full-waveform inversion. It assumes known source wavelets, constant density, isotropic acoustic propagation, a fixed acquisition geometry and a quadratic sponge layer (not a PML). It does not include elastic mode conversion, anisotropy, free-surface multiples, unknown source estimation, field noise or survey geometry from a real seismic project.",
  },
  zh: {
    language: "语言",
    overview: "概览",
    mainNavigation: "主导航",
    algorithmAtlas: "算法图谱",
    modelLibrary: "模型库",
    laboratory: "实验室",
    compare: "模型对比",
    research: "研究文献",
    learningPaths: "学习路径",
    searchModels: "搜索模型",
    sidebarDescription: "面向研究与学习的开放平台，探索智能系统的学习机制。",
    brandTagline: "模型如何学习",
    version: "版本",
    homeLink: "返回 Model Atlas 首页",
    notFoundTitle: "这个页面尚未加入算法图谱。",
    notFoundDescription: "你可以浏览模型库，或返回概览页面。",
    browseModels: "浏览模型库",
    viewGithub: "在 GitHub 上查看",
    openNavigation: "打开导航",
    closeNavigation: "关闭导航",
    skipToContent: "跳转到正文",
    footerCopyright: "© 2026 Model Atlas · 开放研究项目",
    footerTagline: "以好奇心为起点，以数学为基础。",
    homeTitleLead: "更清晰地理解",
    homeTitleEmphasis: "模型",
    homeTitleTail: "如何学习。",
    homeDescription: "一个面向研究的开放平台，帮助你探索模型架构、理解数学原理，并在浏览器中运行可复现的算法实验。",
    exploreModels: "探索模型",
    liveExperiment: "体验交互实验",
    curatedModels: "精选模型",
    modelFamilies: "模型类别",
    liveLaboratories: "交互实验室",
    exploreFamilies: "探索模型类别",
    familyIntro: "从经典机器学习方法到现代神经网络架构。",
    openAtlas: "打开算法图谱",
    selectedModels: "精选模型",
    selectedModelsIntro: "从构成智能系统学习机制的核心方法开始。",
    browseAll: "浏览全部",
    featureTitle: "不只阅读理论，亲自运行实验。",
    featureDescription: "观察梯度下降如何拟合直线，检查每一次参数更新，并导出可复现的实验记录。",
    launchExperiment: "启动第一个实验",
    atlasTitle: "从整体视角理解算法。",
    atlasDescription: "算法并非一棵严格的单一分类树。此交互图谱按照主要用途组织模型，每个模型页面也会关联跨类别的相关方法。",
    machineLearning: "机器学习",
    atlasCenterSubtitle: "架构 · 目标函数 · 方法",
    atlasFootnote: "跨类别关系会在各模型页面中展示。分类仅用于导航，例如 CNN 也可用于生成模型，而 PINN 通常采用 MLP 作为骨干网络。",
    compareTitle: "在一致条件下进行比较。",
    compareDescription: "有效的模型比较需要控制数据集、数据划分、预处理和评价指标。各实验室完成验证后，将逐步推出成对的实时实验。",
    compareKnnTitle: "K 近邻 ↔ 决策树",
    compareKnnDescription: "在相同的二维分类数据上，对比局部邻域方法与轴对齐空间划分。",
    understandKnn: "了解 KNN",
    compareRegressionTitle: "线性回归 ↔ MLP",
    compareRegressionDescription: "在相同回归任务下，观察非线性表示能力如何改变拟合函数。",
    startRegression: "从回归开始",
    compareNote: "第一阶段暂不提供可执行的模型对比。只有实验条件一致时才会展示基准分数。",
    researchTitle: "追溯原始文献。",
    researchDescription: "浏览各精选模型关联的原始论文与基础文献。这些链接可作为深入阅读的起点，并非完整的参考文献目录。",
    openReference: "打开文献",
    externalSource: "外部来源",
    learnTitle: "循序渐进地建立知识体系。",
    learnDescription: "从优化数学基础出发，逐步学习现代人工智能与科学计算所使用的模型架构。",
    learnNote: "这是第一阶段的课程框架；完整课程内容与学习进度追踪将在后续版本推出。",
    learnMath: "数学基础",
    learnMathDescription: "向量、导数、损失函数与优化方法。",
    learnClassical: "经典机器学习",
    learnClassicalDescription: "回归、基于距离的预测与决策树。",
    learnNeural: "神经网络机制",
    learnNeuralDescription: "网络层、激活函数、梯度下降与反向传播。",
    learnModern: "现代模型架构",
    learnModernDescription: "卷积、注意力机制、生成模型与多模态。",
    learnScientific: "科学机器学习",
    learnScientificDescription: "物理约束训练、反问题与算子学习。",
    labIndexTitle: "让想法在这里变成实验。",
    labIndexDescription: "每个交互实验室都会展示运行方式、数据集、参数和数值结果。平台将逐步交付可验证的实验功能。",
    openLab: "进入",
    comingNext: "即将推出",
    modelsTitle: "机器学习模型指南。",
    modelsDescription: "探索基础算法、神经网络架构与科学机器学习模型。每个条目都连接直觉理解、数学原理、模型结构与研究文献。",
    all: "全部",
    searchPlaceholder: "搜索模型、方法或任务…",
    filterByFamily: "按模型类别筛选",
    showing: "显示",
    of: "/",
    modelsCount: "个模型",
    noModels: "没有找到匹配的模型，请尝试其他类别或关键词。",
    levelFoundation: "基础",
    levelIntermediate: "进阶",
    levelAdvanced: "高级",
    modeLiveTraining: "实时训练",
    modeLiveCompute: "实时计算",
    modeTrace: "过程回放",
    modePlanned: "计划中",
    labTitleLinear: "线性回归实验室",
    labDescLinear: "在浏览器中使用固定随机种子的合成数据运行梯度下降，追踪每次参数更新并导出可复现实验记录。",
    labTitleKnn: "K 近邻实验室",
    labDescKnn: "拖动查询点，观察一次预测的完整过程：距离计算、最近邻选择、投票与决策区域。比较距离度量、K 值和特征缩放的影响。",
    labTitleTree: "决策树实验室",
    labDescTree: "逐步生长分类决策树，观察候选阈值、信息纯度变化，以及树深度对留出集准确率的影响。",
    labTitleMlp: "多层感知机实验室",
    labDescMlp: "观察一个训练步骤如何经过最多三层隐藏层：加权求和、激活函数、Softmax、反向传播误差与参数更新。切换 tanh、sigmoid 和 ReLU，观察梯度变化。",
    labTitleCnn: "卷积神经网络实验室",
    labDescCnn: "检查卷积窗口，训练波形分类器，并追踪权重更新。",
    labTitleAttention: "注意力机制实验室",
    labDescAttention: "输入自己的句子，逐步查看一个注意力头的计算过程：嵌入、Query、Key、Value、分数、Softmax 与加权求和，并比较手工构造和随机注意力头。",
    labTitlePinn: "物理信息神经网络实验室",
    labDescPinn: "训练由震源驱动的二维声波 PINN，并与 FDTD 参考解对比；同时探索二维 Poisson 场和一维反演振子。",
    labTitleRegression: "集成回归实验室",
    labDescRegression: "在相同数据上训练 AdaBoost、Gradient Boosting、Random Forest、CatBoost 和 RBF Network，回放模型构建过程并比较误差。",
    labTitleSvm: "RBF-SVM 实验室",
    labDescSvm: "使用 SMO 训练核支持向量机，检查支持向量与分类间隔，对比线性核和 RBF 核，并评估独立测试集。",
    familyClassical: "经典机器学习",
    familyEnsemble: "集成学习",
    familyDeep: "深度学习",
    familyGenerative: "生成式人工智能",
    familyScientific: "科学机器学习",
    familyDescClassical: "推断、决策与优化方法的基础。",
    familyDescEnsemble: "通过投票、平均或提升算法组合多个简单模型。",
    familyDescDeep: "从网络层与卷积到上下文注意力机制。",
    familyDescGenerative: "理解合成数据背后的生成过程。",
    familyDescScientific: "将数学方程与物理约束融入机器学习。",
    seismicBack: "实验室",
    seismicPageTitle: "地震正演与速度反演",
    seismicPageDescription: "从已知的合成地下速度模型出发，利用地震记录恢复速度估计。检查正演物理、观测系统、炮集、伴随梯度与数据误差下降过程。",
    seismicEyebrow: "实时地球物理计算 · 二维声学全波形反演",
    seismicIntroTitle: "利用地震炮集恢复地下速度模型",
    seismicIntroDescription: "在非均匀声学介质中生成多炮合成地震记录，再使用离散伴随状态梯度更新平方速度模型，降低观测炮集与预测炮集之间的误差。",
    seismicEquationDescription: "密度恒定 · 声波速度可变 · 显式有限差分 · 二次海绵吸收边界",
    seismicSolver: "正演与反演求解器",
    seismicMetricMisfit: "归一化数据误差",
    seismicMetricMisfitHint: "多炮最小二乘目标函数",
    seismicMetricReduction: "误差下降比例",
    seismicMetricReductionHint: "相对于初始模型",
    seismicMetricGradient: "梯度均方根",
    seismicMetricGradientHint: "伴随梯度 · q = c²",
    seismicMetricStep: "接受的步长",
    seismicMetricStepHint: "当前迭代",
    seismicModelsTitle: "地下速度模型",
    seismicModelsDescription: "对比合成真实模型、平滑初始模型与当前反演结果。震源十字和检波点标记展示观测系统位置。",
    seismicTrueModel: "合成真实模型",
    seismicTrueModelSub: "仅用于生成基准数据",
    seismicInitialModel: "初始速度模型",
    seismicInitialModelSub: "平滑的垂向速度梯度",
    seismicRecoveredModel: "反演恢复模型",
    seismicRecoveredModelSub: "当前伴随反演估计结果",
    seismicLowerVelocity: "低速度",
    seismicHigherVelocity: "高速度",
    seismicSurface: "地表",
    seismicDepth: "深度",
    seismicModelNote: "速度采用归一化模型单位/秒。界面展示合成真实模型用于教学验证；在真实资料反演中，该模型通常未知。",
    seismicGatherTitle: "多炮观测系统与炮集",
    seismicGatherDescription: "每个震源生成独立的检波器—时间记录。选择不同炮次，对比目标数据、当前正演预测及其残差。",
    seismicShot: "炮次",
    seismicObserved: "合成观测数据",
    seismicObservedSub: "由真实速度模型生成",
    seismicPredicted: "预测数据",
    seismicPredictedSub: "当前反演速度模型的正演结果",
    seismicResidual: "数据残差",
    seismicResidualSub: "预测数据 − 观测数据",
    seismicReceiverPosition: "检波点位置 →",
    seismicTimeDown: "时间向下递增",
    seismicShotLocations: "个震源位置",
    seismicSurfaceReceivers: "个地表检波点/炮",
    seismicConvergence: "反演收敛过程",
    seismicConvergenceDescription: "归一化炮集最小二乘误差 · 对数坐标",
    seismicInitial: "初始值",
    seismicCurrent: "当前值",
    seismicVelocityModel: "速度模型",
    seismicLayeredLens: "层状模型 + 低速透镜体",
    seismicDippingBlock: "倾斜界面 + 高速块体",
    seismicParameter: "反演参数",
    seismicParameterDescription: "平方速度 q = c² · 有界更新 · 回溯线搜索",
    seismicPause: "暂停反演",
    seismicRun: "运行反演",
    seismicRunAgain: "重新运行",
    seismicStepOne: "单步迭代",
    seismicReset: "重置实验",
    seismicIterations: "次迭代",
    seismicMethod: "数值方法与适用范围",
    seismicMethodOne: "正演求解器采用二阶时间更新与五点空间 Laplacian 离散，求解密度恒定的声学方程。反演针对 q = c² 计算离散伴随梯度，进行轻度平滑和速度范围约束，并通过回溯线搜索确保只有多炮数据误差下降时才接受更新。",
    seismicMethodTwo: "这是一个紧凑的合成教学实验，并非生产级全波形反演系统。模型假设震源子波已知、密度恒定、声学各向同性、观测系统固定，并使用二次海绵吸收边界（不是 PML）。当前未考虑弹性波模式转换、各向异性、自由表面多次波、未知震源估计、野外噪声或真实地震工区观测几何。",
  },
} as const;

export type TranslationKey = keyof typeof messages.en;

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = "model-atlas-language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh") {
      setLanguageState(saved);
      document.documentElement.lang = saved === "zh" ? "zh-CN" : "en";
    }
  }, []);

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  };

  const t = (key: TranslationKey) => messages[language][key];

  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider.");
  return context;
}

export const familyLabelsZh: Record<string, string> = {
  "Classical ML": "经典机器学习",
  "Ensemble Learning": "集成学习",
  "Deep Learning": "深度学习",
  "Generative AI": "生成式人工智能",
  "Scientific ML": "科学机器学习",
};

export const familySummariesZh: Record<string, string> = {
  "Classical ML": "推断、决策与优化方法的基础。",
  "Ensemble Learning": "通过投票、平均或提升算法组合多个简单模型。",
  "Deep Learning": "从网络层与卷积到上下文注意力机制。",
  "Generative AI": "理解合成数据背后的生成过程。",
  "Scientific ML": "将数学方程与物理约束融入机器学习。",
};

export const modelSummariesZh: Record<string, string> = {
  "linear-regression": "用输入特征的加权和预测连续目标，是理解模型参数、残差与梯度下降的基础。",
  knn: "根据距离最近的已标记样本进行预测，直观展示局部结构与特征缩放的影响。",
  "decision-tree": "通过特征阈值递归划分数据，以可解释的规则完成预测。",
  mlp: "通过全连接层与非线性激活逐层学习复杂函数。",
  cnn: "通过共享卷积核提取局部模式与层级特征。",
  transformer: "利用注意力机制建立序列不同位置之间的上下文联系。",
  diffusion: "通过逐步加噪与学习反向去噪过程生成数据。",
  pinn: "将控制方程与物理约束融入神经网络训练和求解。",
  adaboost: "迭代关注前一轮难以正确预测的样本，并组合多个弱学习器。",
  "gradient-boosting": "逐轮拟合损失函数的负梯度，构建加性预测模型。",
  "random-forest": "通过自助采样和随机特征子集训练多棵决策树并进行集成。",
  catboost: "面向类别特征优化的梯度提升决策树算法。",
  "rbf-network": "以径向基函数作为隐藏层响应，完成非线性映射与函数逼近。",
  "rbf-svm": "使用高斯径向基核学习非线性最大间隔分类边界。",
};

export const labTranslationsZh: Record<string, { title: string; description: string }> = {
  "/lab/linear-regression": { title: "线性回归实验室", description: messages.zh.labDescLinear },
  "/lab/knn": { title: "K 近邻实验室", description: messages.zh.labDescKnn },
  "/lab/decision-tree": { title: "决策树实验室", description: messages.zh.labDescTree },
  "/lab/mlp": { title: "多层感知机实验室", description: messages.zh.labDescMlp },
  "/lab/cnn": { title: "卷积神经网络实验室", description: messages.zh.labDescCnn },
  "/lab/attention": { title: "注意力机制实验室", description: messages.zh.labDescAttention },
  "/lab/pinn": { title: "物理信息神经网络实验室", description: messages.zh.labDescPinn },
  "/lab/regression": { title: "集成回归实验室", description: messages.zh.labDescRegression },
  "/lab/rbf-svm": { title: "RBF-SVM 实验室", description: messages.zh.labDescSvm },
};

export const plannedLabNamesZh: Record<string, string> = {
  diffusion: "扩散模型",
  "random-forest": "随机森林",
  "gradient-boosting": "梯度提升",
};

export function getLabTranslation(href: string, title: string, description: string, language: Language) {
  if (language !== "zh") return { title, description };
  return labTranslationsZh[href] ?? { title, description };
}


export function translateFamily(family: string, language: Language) {
  return language === "zh" ? (familyLabelsZh[family] ?? family) : family;
}

export function translateFamilySummary(family: string, fallback: string, language: Language) {
  return language === "zh" ? (familySummariesZh[family] ?? fallback) : fallback;
}

export function translateModelSummary(slug: string, fallback: string, language: Language) {
  return language === "zh" ? (modelSummariesZh[slug] ?? fallback) : fallback;
}

export function translateModelLevel(level: string, language: Language) {
  if (language !== "zh") return level;
  if (level === "Foundation") return messages.zh.levelFoundation;
  if (level === "Intermediate") return messages.zh.levelIntermediate;
  if (level === "Advanced") return messages.zh.levelAdvanced;
  return level;
}

export function translateExecutionMode(mode: string, language: Language) {
  if (language !== "zh") {
    if (mode === "live-training") return messages.en.modeLiveTraining;
    if (mode === "live-computation") return messages.en.modeLiveCompute;
    if (mode === "trace") return messages.en.modeTrace;
    return messages.en.modePlanned;
  }
  if (mode === "live-training") return messages.zh.modeLiveTraining;
  if (mode === "live-computation") return messages.zh.modeLiveCompute;
  if (mode === "trace") return messages.zh.modeTrace;
  return messages.zh.modePlanned;
}
