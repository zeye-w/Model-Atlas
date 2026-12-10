import assert from "node:assert/strict";
import testCase from "node:test";
import { labPages, models, families } from "../src/content/models";
import {
  familyLabelsZh, labTranslationsZh, modelSummariesZh, translateExecutionMode,
  translateFamily, translateModelLevel, translateModelSummary, type Language,
} from "../src/lib/i18n";

testCase("Chinese labels cover every model family", () => {
  for (const family of families) {
    assert.ok(familyLabelsZh[family], "missing Chinese family label for " + family);
    assert.notEqual(translateFamily(family, "zh"), family);
    assert.equal(translateFamily(family, "en"), family);
  }
});

testCase("Chinese model summaries cover every model in the catalogue", () => {
  for (const model of models) {
    assert.ok(modelSummariesZh[model.slug], "missing Chinese summary for " + model.slug);
    assert.notEqual(translateModelSummary(model.slug, model.summary, "zh"), model.summary);
    assert.equal(translateModelSummary(model.slug, model.summary, "en"), model.summary);
  }
});

testCase("Chinese laboratory descriptions cover every existing laboratory route", () => {
  for (const lab of labPages) {
    assert.ok(labTranslationsZh[lab.href], "missing Chinese laboratory translation for " + lab.href);
  }
});

testCase("model levels and execution modes have stable bilingual labels", () => {
  assert.equal(translateModelLevel("Foundation", "zh"), "基础");
  assert.equal(translateModelLevel("Intermediate", "zh"), "进阶");
  assert.equal(translateModelLevel("Advanced", "zh"), "高级");
  assert.equal(translateExecutionMode("live-training", "zh"), "实时训练");
  assert.equal(translateExecutionMode("live-computation", "zh"), "实时计算");
  assert.equal(translateExecutionMode("planned", "zh"), "计划中");
  const language: Language = "en";
  assert.equal(translateExecutionMode("live-training", language), "Live training");
});
