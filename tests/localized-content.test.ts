import assert from "node:assert/strict";
import { localizedPageTitle } from "../src/lib/page-title";
import testCase from "node:test";
import { attentionPhaseText } from "../src/content/attention-phases";
import { cnnLessons } from "../src/content/cnn-theory";
import { mlpPhaseText } from "../src/content/mlp-phases";
import { models } from "../src/content/models";
import { pinnFormulas } from "../src/content/pinn-formulas";
import { phases } from "../src/lib/attention";
import { modelStructureSpecs } from "../src/lib/model-structure";
import { localizedTextZh, translateLabText } from "../src/lib/localized-content";

testCase("shared lab dictionary contains substantial bilingual UI coverage", () => {
  assert.ok(Object.keys(localizedTextZh).length >= 900);
  assert.equal(translateLabText("Training controls", "zh"), "训练控制");
  assert.equal(translateLabText("Training controls", "en"), "Training controls");
  assert.equal(translateLabText("CNN", "zh"), "CNN");
  assert.equal(translateLabText("Step 5 of 100", "zh"), "第 5 / 100 步");
  assert.equal(translateLabText("Layer 2 weights", "zh"), "第 2 层权重");
  assert.equal(translateLabText("Weighted sum · layer 2", "zh"), "加权求和 · 第 2 层");
  assert.equal(translateLabText("Arc thickness is how much “cat” attends to each word.", "zh"), "连线粗细表示“cat”分配给各个词的注意力权重。");
});

testCase("every model-detail content field has a Chinese translation", () => {
  for (const model of models) {
    const values = [
      model.name, model.family, model.paradigm, model.summary, model.overview,
      model.formulaDescription, ...model.architecture, ...model.strengths,
      ...model.limitations, ...model.useCases,
    ];
    for (const value of values) {
      if (/^[A-Z0-9 /·-]+$/.test(value)) continue;
      assert.ok(localizedTextZh[value], "missing model-detail translation for " + model.slug + ": " + value);
    }
  }
});

testCase("every MLP animation explanation has a Chinese translation", () => {
  for (const [phase, value] of Object.entries(mlpPhaseText)) {
    assert.ok(localizedTextZh[value.summary], "missing MLP phase translation: " + phase);
    assert.notEqual(translateLabText(value.summary, "zh"), value.summary);
  }
});

testCase("every attention animation explanation and phase title has a Chinese translation", () => {
  for (const [phase, value] of Object.entries(attentionPhaseText)) {
    assert.ok(localizedTextZh[value.summary], "missing attention phase translation: " + phase);
    assert.notEqual(translateLabText(value.summary, "zh"), value.summary);
  }
  for (const phase of phases) {
    assert.ok(localizedTextZh[phase.title], "missing attention phase title: " + phase.id);
  }
});

testCase("conceptual model structure maps have Chinese translations", () => {
  for (const [slug, spec] of Object.entries(modelStructureSpecs)) {
    for (const value of [spec.eyebrow, spec.summary, ...spec.stageDetails]) {
      assert.ok(localizedTextZh[value], "missing structure-map translation for " + slug + ": " + value);
    }
  }
});

testCase("CNN theory and PINN formula labels have Chinese translations", () => {
  for (const lesson of cnnLessons) {
    assert.ok(localizedTextZh[lesson.title], "missing CNN theory title: " + lesson.title);
  }
  for (const formula of Object.values(pinnFormulas)) {
    assert.ok(localizedTextZh[formula.label], "missing PINN formula label: " + formula.label);
  }
});

testCase("unknown text and mathematical notation remain unchanged", () => {
  assert.equal(translateLabText("An untranslated diagnostic string.", "zh"), "An untranslated diagnostic string.");
  assert.equal(translateLabText("uₜₜ + 2σuₜ − c²∇²u = s", "zh"), "uₜₜ + 2σuₜ − c²∇²u = s");
});

testCase("strings assembled at render time are translated", () => {
  const cases: [string, string][] = [
    ["STAGE 01 / 08", "阶段 01 / 08"],
    [" · structure map", " · 结构示意图"],
    ["of 6,000", "共 6,000"],
    ["FDTD reference · t = 0.120", "FDTD 参考解 · t = 0.120"],
    ["Neuron 3: 0.12345", "神经元 3：0.12345"],
    ["PINN 预测 wavefield", "PINN 预测 波场"],
    ["解析解 heatmap", "解析解 热力图"],
    ["8 Gaussian units scaled by their weights", "8 个按权重缩放的高斯单元"],
    ["AdaBoost after stage 3: train RMSE 0.100, test RMSE 0.200", "AdaBoost 第 3 阶段：训练集 RMSE 0.100，测试集 RMSE 0.200"],
    [" (Euclidean)", "（欧氏距离）"],
    [" · Gradient: ", " · 梯度："],
    [" distances in total", " 个距离"],
  ];
  for (const [source, expected] of cases) assert.equal(translateLabText(source, "zh"), expected);
});

testCase("every catalogue key is reachable through translateLabText", () => {
  for (const [source, target] of Object.entries(localizedTextZh)) {
    assert.equal(translateLabText(source, "zh").trim(), target.trim(), "unreachable catalogue key: " + JSON.stringify(source));
  }
});

testCase("cached translations still respect the active language", () => {
  assert.equal(translateLabText("Training controls", "zh"), "训练控制");
  assert.equal(translateLabText("Training controls", "en"), "Training controls");
});


testCase("remaining classifier labels and live diagnostics are translated", () => {
  const cases: [string, string][] = [
    ["Three Gaussian clusters that partly overlap.", "三个部分重叠的高斯数据簇。"],
    ["Opposite quadrants share a class: no single split separates them.", "相对的象限属于同一类别：单次划分无法分离两个类别。"],
    ["Weak tree 3", "弱学习树 3"],
    ["1,024 parameters", "1,024 个参数"],
    ["256 SGD updates.", "256 次 SGD 更新。"],
    ["12 points left out of this tree (out-of-bag)", "12 个袋外样本"],
  ];
  for (const [source, target] of cases) {
    assert.equal(translateLabText(source, "zh"), target);
    assert.equal(translateLabText(source, "en"), source);
  }
});


testCase("linear regression dynamic accessibility labels and iteration units are localized", () => {
  assert.equal(translateLabText("steps", "zh"), "步");
  assert.equal(translateLabText("Mathematical inspector", "zh"), "数学计算解析");
  assert.equal(translateLabText("Scientific note.", "zh"), "科学说明：");
  assert.equal(translateLabText("Scatter plot of 42 synthetic observations and fitted line at step 1. Current weight 0.125, bias 0.250.", "zh"), "42 个合成观测样本与第 1 步拟合直线的散点图。当前权重 0.125，偏置 0.250。");
  assert.equal(translateLabText("Loss history with 2 recorded steps. Latest mean squared error 1.25000.", "zh"), "记录了 2 步的损失历史。最新均方误差 1.25000。");
});

testCase("browser titles follow locale for all models and labs", () => {
  assert.equal(localizedPageTitle("/lab/linear-regression", "zh"), "线性回归实验室 | Model Atlas");
  assert.equal(localizedPageTitle("/lab/linear-regression", "en"), "Linear Regression Lab | Model Atlas");
  for (const model of models) {
    assert.equal(localizedPageTitle("/models/" + model.slug, "zh"), model.chineseName + " | Model Atlas");
    assert.equal(localizedPageTitle("/models/" + model.slug, "en"), model.name + " | Model Atlas");
  }
  assert.equal(localizedPageTitle("/missing", "zh"), undefined);
});
