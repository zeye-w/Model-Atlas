import assert from "node:assert/strict";
import test from "node:test";
import { models } from "../src/content/models";
import { getModelStructureSpec, modelStructureSpecs } from "../src/lib/model-structure";

test("every model has a dedicated, typed structure visualization", () => {
  assert.deepEqual(Object.keys(modelStructureSpecs).sort(), models.map((model) => model.slug).sort());
  for (const model of models) {
    const spec = getModelStructureSpec(model.slug);
    assert.ok(spec, model.slug + " must have a structure renderer");
    assert.ok(spec.summary.length > 40, model.slug + " must explain its visual structure");
    assert.equal(spec.stageDetails.length, model.architecture.length, model.slug + " must explain every architecture stage");
    assert.ok(spec.stageDetails.every((detail) => detail.length > 30), model.slug + " stage descriptions must be substantive");
  }
});

test("classical algorithms are not mislabeled as neural networks", () => {
  assert.equal(getModelStructureSpec("knn")?.kind, "neighbors");
  assert.equal(getModelStructureSpec("decision-tree")?.kind, "tree");
  assert.equal(getModelStructureSpec("rbf-svm")?.kind, "rbf-svm");
  assert.equal(getModelStructureSpec("random-forest")?.kind, "random-forest");
  assert.equal(getModelStructureSpec("mlp")?.kind, "network");
  assert.equal(getModelStructureSpec("cnn")?.kind, "cnn");
});
