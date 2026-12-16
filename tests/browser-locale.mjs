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
    const candidates = await page.locator("main").evaluate(main => {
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
