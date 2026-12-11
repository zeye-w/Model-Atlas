import assert from "node:assert/strict";
import testCase from "node:test";
import { attentionPhaseText } from "../src/content/attention-phases";
import { mlpPhaseText } from "../src/content/mlp-phases";
import { localizedTextZh, translateLabText } from "../src/lib/localized-content";

testCase("shared lab dictionary contains substantial bilingual UI coverage", () => {
  assert.ok(Object.keys(localizedTextZh).length >= 800);
  assert.equal(translateLabText("Training controls", "zh"), "训练控制");
  assert.equal(translateLabText("Training controls", "en"), "Training controls");
  assert.equal(translateLabText("CNN", "zh"), "CNN");
  assert.equal(translateLabText("Step 5 of 100", "zh"), "第 5 / 100 步");
  assert.equal(translateLabText("Layer 2 weights", "zh"), "第 2 层权重");
  assert.equal(translateLabText("Arc thickness is how much “cat” attends to each word.", "zh"), "连线粗细表示“cat”分配给各个词的注意力权重。");
});

testCase("every MLP animation explanation has a Chinese translation", () => {
  for (const [phase, value] of Object.entries(mlpPhaseText)) {
    assert.ok(localizedTextZh[value.summary], "missing MLP phase translation: " + phase);
    assert.notEqual(translateLabText(value.summary, "zh"), value.summary);
  }
});

testCase("every attention animation explanation has a Chinese translation", () => {
  for (const [phase, value] of Object.entries(attentionPhaseText)) {
    assert.ok(localizedTextZh[value.summary], "missing attention phase translation: " + phase);
    assert.notEqual(translateLabText(value.summary, "zh"), value.summary);
  }
});

testCase("unknown text and mathematical notation remain unchanged", () => {
  assert.equal(translateLabText("An untranslated diagnostic string.", "zh"), "An untranslated diagnostic string.");
  assert.equal(translateLabText("uₜₜ + 2σuₜ − c²∇²u = s", "zh"), "uₜₜ + 2σuₜ − c²∇²u = s");
});
