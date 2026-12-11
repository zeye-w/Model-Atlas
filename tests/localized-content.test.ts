import assert from "node:assert/strict";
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
