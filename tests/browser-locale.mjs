import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.BASE_URL || "http://localhost:4173";
const routes = [
  "/", "/atlas", "/models", "/lab", "/compare", "/research", "/learn",
  ...["linear-regression", "knn", "decision-tree", "mlp", "cnn", "attention", "pinn", "regression", "rbf-svm", "seismic-inversion"].map(x => "/lab/" + x),
  ...["linear-regression", "knn", "decision-tree", "mlp", "cnn", "transformer", "diffusion", "pinn", "adaboost", "gradient-boosting", "random-forest", "catboost", "rbf-network", "rbf-svm"].map(x => "/models/" + x),
];

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  await page.goto(base + "/lab/linear-regression");
  const toggle = (name) => page.locator(".language-switch:visible").getByRole("button", { name, exact: true });
  await toggle("中文").click();
  await page.waitForFunction(() => document.documentElement.lang === "zh-CN" && document.title === "线性回归实验室 | Model Atlas");
  await page.getByRole("button", { name: "单步执行", exact: true }).click();
  assert.equal(await page.locator(".lab-side-column .metric strong").first().innerText(), "1");
  const metrics = await page.locator(".lab-side-column .metric strong").allTextContents();
  assert.match(await page.locator(".training-meta").innerText(), /最大迭代步数：240/);
  assert.match(await page.locator("#regression-data-plot").getAttribute("aria-label"), /第 1 步/);
  await toggle("EN").click();
  await page.waitForFunction(() => document.documentElement.lang === "en" && document.title === "Linear Regression Lab | Model Atlas");
  assert.deepEqual(await page.locator(".lab-side-column .metric strong").allTextContents(), metrics);
  await page.getByRole("button", { name: "One step", exact: true }).waitFor();
  await toggle("中文").click();
  await page.waitForFunction(() => document.documentElement.lang === "zh-CN");
  assert.deepEqual(await page.locator(".lab-side-column .metric strong").allTextContents(), metrics);
  console.log("PASS: locale switch preserves regression parameters, results and step count");

  for (const path of routes) {
    const response = await page.goto(base + path, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200, path);
    await page.waitForFunction(() => document.documentElement.lang === "zh-CN" && /[\u3400-\u9fff]/.test(document.title));
    await page.locator("main h1").first().waitFor({ state: "attached" });
    const heading = await page.locator("main h1").first().textContent();
    // Diagnostic only: acronyms, research titles and user data can be legitimate English.
    // English sentences in the attention lab are deliberate example inputs, not untranslated UI copy.\n    const candidates = await page.locator("main").evaluate(main => {
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      const result = new Set();
      let node;
      while ((node = walker.nextNode())) {
        const value = node.textContent.trim().replace(/\s+/g, " ");
        if (!value || /[\u3400-\u9fff]/.test(value) || !/[a-zA-Z]{3,}(?:[ -]+[a-zA-Z]{3,}){2,}/.test(value)) continue;
        if (node.parentElement?.closest("script, style, .katex, [translate=no], [lang=zh], code")) continue;
        if (!node.parentElement?.getClientRects().length) continue;
        result.add(value.slice(0, 220));
      }
      return [...result].slice(0, 30);
    });

    const criticalCopy = {
      "/lab/knn": [
        ["KNN 没有显式训练步骤", "KNN has no training step:"],
        ["所有距离、投票结果和着色决策区域均由浏览器实时计算", "Every distance, vote and coloured region is computed"],
      ],
      "/lab/mlp": [["所有数值、梯度和参数更新均由浏览器中的实际代码计算", "Every value, gradient and update is computed in your browser"]],
      "/lab/decision-tree": [
        ["节点 #6（17 个样本）在两个特征上的所有候选阈值", "Every threshold on both features for node #6"],
        ["决策树由本网站在浏览器中运行的 CART 实现生成", "The tree is grown in your browser by this site"],
      ],
      "/lab/linear-regression": [["本教学实验使用单特征合成数据集和全批量梯度下降", "this educational experiment uses a synthetic one-feature dataset"]],
      "/lab/cnn": [["有效卷积核宽度", "Effective kernel width"]],
      "/lab/attention": [["本页所有矩阵均根据你输入的句子在浏览器中实时计算", "Every matrix on this page is computed in your browser"]],
      "/lab/pinn": [
        ["PINN 的物理方程残差", "Physics residual of the PINN"],
        ["声学示例采用均匀常速度介质、Ricker 子波震源和二次海绵吸收层", "The acoustic example uses a homogeneous constant-velocity medium"],
        ["PINN 场 RMSE", "PINN field RMSE"],
        ["相对于解析解", "against analytic solution"],
        ["。作为量级参考，这里的 u″ 和 ku 各自在约 ±400 范围内变化", "For scale, u″ and ku each swing through about ±400 here"],
      ],
      "/lab/rbf-svm": [
        ["彩色区域由训练完成的决策函数计算得到", "The coloured field is computed from the trained decision function"],
        ["浏览器会计算核矩阵", "The browser computes the kernel matrix"],
      ],
      "/lab/regression": [
        ["第 120 轮：决策树拟合当前残差", "Round 120: tree fits the residuals"],
        ["五种算法均由本网站代码实现", "All five algorithms are implemented in this site"],
        ["：拟合曲线", ": the fitted curve"],
        ["最低测试误差出现在", "Lowest test error at"],
      ],
      "/models/diffusion": [["在时间步 t，干净数据与高斯噪声按一定比例混合", "Clean data mixes with Gaussian noise at step t"]],
      "/models/cnn": [
        ["留出测试样本", "Held-out sample"],
        ["低频波形", "Low-frequency waveform"],
        ["高频波形", "High-frequency waveform"],
      ],
      "/models/linear-regression": [["运行真实方程，而不只是观看动画", "Run the equation, not just the animation"]],
    }[path];
    if (criticalCopy) {
      const body = await page.locator("main").innerText();
      for (const [chinese, english] of criticalCopy) {
        assert.ok(body.includes(chinese), path + " should render its verified Chinese copy: " + chinese);
        assert.ok(!body.includes(english), path + " still renders a known English source string: " + english);
      }
    }
    console.log(JSON.stringify({ path, title: await page.title(), heading, untranslatedCandidates: candidates }));
    await toggle("EN").click();
    await page.waitForFunction(() => document.documentElement.lang === "en" && !/[\u3400-\u9fff]/.test(document.title));
    await toggle("中文").click();
    await page.waitForFunction(() => document.documentElement.lang === "zh-CN" && /[\u3400-\u9fff]/.test(document.title));
  }
  console.log("PASS: bilingual titles and stored locale across " + routes.length + " routes");
} finally {
  await browser.close();
}
