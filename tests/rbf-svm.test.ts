import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluateSvm,
  kernelMatrix,
  kernelValue,
  makeDataset,
  predictSvm,
  serializeExperiment,
  splitDataset,
  trainSvm,
} from "../src/lib/rbf-svm";

const OPTIONS = { kernel: "rbf" as const, C: 2, gamma: 2 };

test("Gaussian RBF and linear kernels return the expected similarities", () => {
  assert.equal(kernelValue([1, 2], [1, 2], "rbf", 3), 1);
  assert.ok(Math.abs(kernelValue([0, 0], [1, 0], "rbf", 2) - Math.exp(-2)) < 1e-12);
  assert.equal(kernelValue([1, 2], [3, 4], "linear"), 11);
});

test("kernel matrices are symmetric and the RBF diagonal is one", () => {
  const data = makeDataset("two-moons", 40, 0.05, 7);
  const matrix = kernelMatrix(data, "rbf", 1.7);
  for (let i = 0; i < matrix.length; i++) {
    assert.ok(Math.abs(matrix[i][i] - 1) < 1e-12);
    for (let j = 0; j < matrix.length; j++) assert.ok(Math.abs(matrix[i][j] - matrix[j][i]) < 1e-12);
  }
});

test("all four datasets are balanced, seeded and reproducible", () => {
  for (const kind of ["linear", "xor", "two-moons", "circles"] as const) {
    const first = makeDataset(kind, 120, 0.08, 31);
    assert.deepEqual(first, makeDataset(kind, 120, 0.08, 31));
    assert.notDeepEqual(first, makeDataset(kind, 120, 0.08, 32));
    assert.equal(first.length, 120);
    assert.equal(first.filter((sample) => sample.y === -1).length, 60);
    assert.equal(first.filter((sample) => sample.y === 1).length, 60);
  }
});

test("stratified split is disjoint and preserves both classes", () => {
  const data = makeDataset("xor", 120, 0.1, 42);
  const split = splitDataset(data, 42);
  assert.equal(split.train.length, 90);
  assert.equal(split.test.length, 30);
  assert.equal(new Set([...split.train, ...split.test]).size, data.length);
  assert.equal(split.train.filter((sample) => sample.y === -1).length, 45);
  assert.equal(split.test.filter((sample) => sample.y === 1).length, 15);
  assert.deepEqual(split, splitDataset(data, 42));
});

test("SMO converges on a linearly separable dataset and respects alpha constraints", () => {
  const split = splitDataset(makeDataset("linear", 120, 0.08, 42), 42);
  const model = trainSvm(split.train, { kernel: "linear", C: 2, gamma: 2 });
  assert.equal(model.converged, true);
  assert.ok(model.supportVectorIndices.length > 0);
  assert.ok(model.supportVectorIndices.every((index) => model.alphas[index] > 0));
  assert.ok(model.alphas.every((alpha) => alpha >= -1e-9 && alpha <= 2 + 1e-9));
  const equality = model.alphas.reduce((sum, alpha, index) => sum + alpha * model.samples[index].y, 0);
  assert.ok(Math.abs(equality) < 1e-6, "sum(alpha_i * y_i) must remain zero");
  assert.ok(evaluateSvm(model, split.test).accuracy >= 0.95);
});

test("RBF-SVM learns the nonlinear XOR boundary while a linear kernel cannot", () => {
  const split = splitDataset(makeDataset("xor", 120, 0.1, 42), 42);
  const nonlinear = trainSvm(split.train, OPTIONS);
  const linear = trainSvm(split.train, { ...OPTIONS, kernel: "linear" });
  assert.equal(nonlinear.converged, true);
  assert.ok(evaluateSvm(nonlinear, split.test).accuracy >= 0.95);
  assert.ok(evaluateSvm(nonlinear, split.test).accuracy > evaluateSvm(linear, split.test).accuracy + 0.3);
});

test("RBF-SVM learns concentric circles and a noisy two-moons dataset", () => {
  const circles = splitDataset(makeDataset("circles", 120, 0.1, 42), 42);
  const circleModel = trainSvm(circles.train, OPTIONS);
  assert.ok(evaluateSvm(circleModel, circles.test).accuracy >= 0.95);

  const moons = splitDataset(makeDataset("two-moons", 120, 0.1, 42), 42);
  const moonModel = trainSvm(moons.train, { kernel: "rbf", C: 5, gamma: 4 });
  assert.ok(evaluateSvm(moonModel, moons.test).accuracy >= 0.8);
});

test("gamma changes the nonlinear decision function", () => {
  const split = splitDataset(makeDataset("two-moons", 120, 0.12, 8), 8);
  const low = trainSvm(split.train, { kernel: "rbf", C: 2, gamma: 0.2 });
  const high = trainSvm(split.train, { kernel: "rbf", C: 2, gamma: 7 });
  const probes = [[-1, -0.5], [-0.5, 0.6], [0, 0], [0.5, 0.7], [1, -0.6], [1.2, 0.2]] as const;
  assert.ok(probes.some((point) => predictSvm(low, point) !== predictSvm(high, point)));
});

test("C changes the fitted dual solution and support-vector set", () => {
  const split = splitDataset(makeDataset("two-moons", 120, 0.18, 17), 17);
  const soft = trainSvm(split.train, { kernel: "rbf", C: 0.2, gamma: 3 });
  const hard = trainSvm(split.train, { kernel: "rbf", C: 8, gamma: 3 });
  assert.notDeepEqual(soft.alphas, hard.alphas);
  assert.notEqual(soft.supportVectorIndices.length, hard.supportVectorIndices.length);
});

test("the fitted model contains only training samples; test samples remain held out", () => {
  const split = splitDataset(makeDataset("circles", 120, 0.1, 4), 4);
  const model = trainSvm(split.train, OPTIONS);
  assert.deepEqual(model.samples, split.train);
  const trainIds = new Set(model.samples.map((sample) => sample.id));
  assert.ok(split.test.every((sample) => !trainIds.has(sample.id)));
});

test("evaluation metrics and confusion matrix are internally consistent", () => {
  const split = splitDataset(makeDataset("linear", 80, 0.05, 5), 5);
  const model = trainSvm(split.train, { kernel: "linear", C: 2, gamma: 2 });
  const metrics = evaluateSvm(model, split.test);
  const [[tn, fp], [fn, tp]] = metrics.confusionMatrix;
  assert.equal(tn + fp + fn + tp, split.test.length);
  assert.equal(metrics.count, split.test.length);
  assert.equal(metrics.accuracy, (tn + tp) / split.test.length);
  assert.ok(metrics.precision >= 0 && metrics.precision <= 1);
  assert.ok(metrics.recall >= 0 && metrics.recall <= 1);
  assert.ok(metrics.f1 >= 0 && metrics.f1 <= 1);
});

test("experiment export contains the full reproducible split and fitted model", () => {
  const metadata = { dataset: "xor" as const, noise: 0.1, seed: 42, sampleCount: 120 };
  const split = splitDataset(makeDataset(metadata.dataset, metadata.sampleCount, metadata.noise, metadata.seed), metadata.seed);
  const model = trainSvm(split.train, OPTIONS);
  const exported = JSON.parse(serializeExperiment(model, split.test, metadata));
  assert.equal(exported.schemaVersion, 1);
  assert.deepEqual(exported.metadata, metadata);
  assert.equal(exported.trainingSamples.length, split.train.length);
  assert.equal(exported.testSamples.length, split.test.length);
  assert.equal(exported.model.supportVectorIndices.length, model.supportVectorIndices.length);
  assert.deepEqual(exported.testMetrics, evaluateSvm(model, split.test));
});

test("training is deterministic for the same samples and hyperparameters", () => {
  const split = splitDataset(makeDataset("xor", 80, 0.12, 21), 21);
  const first = trainSvm(split.train, OPTIONS);
  const second = trainSvm(split.train, OPTIONS);
  assert.deepEqual(first.alphas, second.alphas);
  assert.equal(first.bias, second.bias);
  assert.equal(first.iterations, second.iterations);
  assert.equal(first.converged, second.converged);
});
