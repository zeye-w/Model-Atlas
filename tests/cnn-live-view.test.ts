import assert from "node:assert/strict";
import test from "node:test";
import { dataset, makeModel } from "../src/lib/cnn/training";
import { TrainingSession } from "../src/lib/cnn/session";
import { inspectCnnKernel, inspectCnnSample } from "../src/lib/cnn/live-view";

test("CNN inspection exposes the real forward feature-map shapes", () => {
  const samples = dataset(42);
  const sample = samples.test[0];
  const inspection = inspectCnnSample(makeModel(42), sample);
  assert.equal(inspection.input[0].length, 64);
  assert.deepEqual(inspection.first.map((row) => row.length), [60, 60, 60, 60]);
  assert.deepEqual(inspection.pooled.values.map((row) => row.length), [30, 30, 30, 30]);
  assert.deepEqual(inspection.second.map((row) => row.length), Array(8).fill(28));
  assert.equal(inspection.features.length, 8);
  assert.equal(inspection.probabilities.length, 3);
  assert.ok(Math.abs(inspection.probabilities.reduce((sum, value) => sum + value, 0) - 1) < 1e-10);
});

test("CNN kernel inspection matches the exact batch update produced by TrainingSession", () => {
  const session = new TrainingSession({ seed: 42, rate: 0.05, batchSize: 16 });
  session.step();
  const snapshot = session.snapshot();
  assert.ok(snapshot.trace);
  const kernel = inspectCnnKernel(snapshot.trace, "second", 2, 1);
  assert.equal(kernel.before.length, 3);
  assert.deepEqual(kernel.before, snapshot.trace.before.second.weights[2][1]);
  assert.deepEqual(kernel.gradient, snapshot.trace.gradients.second.weights[2][1]);
  assert.deepEqual(kernel.after, snapshot.trace.after.second.weights[2][1]);
  assert.deepEqual(snapshot.trace.after, snapshot.model);
});
