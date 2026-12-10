import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SEISMIC_CONFIG, SeismicInversionSession, computeShotGradient, makeAcquisition,
  makeInitialVelocityModel, makeVelocityModel, simulateShot, surveyMisfit,
  type SeismicConfig,
} from "../src/lib/seismic/acoustic2d";

const smallConfig = (): SeismicConfig => ({
  ...DEFAULT_SEISMIC_CONFIG,
  gridSize: 17,
  duration: 0.5,
  frequency: 8,
  sourceCount: 3,
  receiverCount: 9,
  maxIterations: 3,
  stepFraction: 0.12,
});

const rms = (values: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i] * values[i];
  return Math.sqrt(sum / Math.max(1, values.length));
};

test("heterogeneous velocity presets produce finite, spatially varying models", () => {
  for (const preset of ["layered-lens", "dipping-block"] as const) {
    const model = makeVelocityModel(preset, 17);
    assert.equal(model.length, 17 * 17);
    assert.ok(model.every((value) => Number.isFinite(value) && value >= 1.3 && value <= 2.5));
    assert.ok(Math.max(...model) - Math.min(...model) > 0.3);
  }
});

test("the acquisition geometry is deterministic and lies on the finite-difference grid", () => {
  const config = smallConfig(), a = makeAcquisition(config), b = makeAcquisition(config);
  assert.equal(a.sources.length, config.sourceCount);
  assert.equal(a.receivers.length, config.receiverCount);
  assert.deepEqual(a.sources, b.sources);
  assert.deepEqual(a.receivers, b.receivers);
  for (const point of [...a.sources, ...a.receivers]) {
    assert.ok(Number.isInteger(point.x * (config.gridSize - 1)));
    assert.ok(Number.isInteger(point.z * (config.gridSize - 1)));
    assert.ok(point.z > config.spongeThickness);
  }
});

test("the heterogeneous acoustic forward solver is CFL-stable and records finite shot gathers", () => {
  const config = smallConfig(), model = makeVelocityModel("layered-lens", config.gridSize);
  const { sources, receivers } = makeAcquisition(config);
  const shot = simulateShot(model, sources[0], receivers, config, true);
  assert.ok(config.velocityMax * shot.dt / (1 / (config.gridSize - 1)) < 1 / Math.sqrt(2));
  assert.equal(shot.samples.length, (shot.steps + 1) * receivers.length);
  assert.equal(shot.states?.length, shot.steps + 1);
  assert.ok(shot.samples.every(Number.isFinite));
  assert.ok(shot.samples.some((value) => Math.abs(value) > 1e-12));
  assert.ok(shot.states?.[0].every((value) => value === 0));
});

test("the discrete adjoint gradient with respect to c squared matches a central finite difference", () => {
  const config = smallConfig(), n = config.gridSize;
  const truth = makeVelocityModel("layered-lens", n);
  const initial = makeInitialVelocityModel(n);
  const { sources, receivers } = makeAcquisition(config);
  const observed = simulateShot(truth, sources[1], receivers, config).samples;
  const scale = rms(observed);
  const result = computeShotGradient(initial, sources[1], receivers, observed, config, scale);
  const ix = Math.floor(n * 0.5), iz = Math.floor(n * 0.5), index = iz * n + ix;
  const epsilon = 1e-4, q = initial[index] * initial[index];
  const plus = initial.slice(), minus = initial.slice();
  plus[index] = Math.sqrt(q + epsilon);
  minus[index] = Math.sqrt(q - epsilon);
  const objective = (model: Float64Array) => {
    const predicted = simulateShot(model, sources[1], receivers, config).samples;
    return surveyMisfit([{ source: sources[1], samples: predicted }],
      [{ source: sources[1], samples: observed }], scale);
  };
  const finiteDifference = (objective(plus) - objective(minus)) / (2 * epsilon);
  assert.ok(Math.abs(result.gradientQ[index] - finiteDifference)
    <= 2e-3 * Math.max(1e-12, Math.abs(finiteDifference)),
  "adjoint " + result.gradientQ[index] + " vs finite difference " + finiteDifference);
});

test("one multi-shot inversion iteration reduces normalized data misfit", () => {
  const config = smallConfig(), session = new SeismicInversionSession("layered-lens", config);
  const before = session.misfit;
  session.step();
  assert.equal(session.iteration, 1);
  assert.ok(session.misfit < before, "misfit should decrease from " + before + " but was " + session.misfit);
  assert.ok(session.acceptedStep > 0);
  assert.equal(session.predicted.length, config.sourceCount);
});

test("the inversion session exposes truth, starting model, recovered model and selected shot gathers", () => {
  const config = smallConfig(), session = new SeismicInversionSession("dipping-block", config);
  const initial = session.snapshot(1);
  assert.equal(initial.trueVelocity.length, config.gridSize ** 2);
  assert.equal(initial.initialVelocity.length, config.gridSize ** 2);
  assert.equal(initial.currentVelocity.length, config.gridSize ** 2);
  assert.equal(initial.targetGather.length, initial.times.length * config.receiverCount);
  assert.equal(initial.predictedGather.length, initial.targetGather.length);
  assert.equal(initial.residualGather.length, initial.targetGather.length);
  assert.equal(initial.selectedShot, 1);
  assert.equal(initial.history.length, 1);
  session.runSteps(2);
  const updated = session.snapshot(2);
  assert.equal(updated.iteration, 2);
  assert.equal(updated.history.length, 3);
  assert.equal(updated.selectedShot, 2);
  assert.ok(Number.isFinite(updated.misfit));
  assert.ok(updated.currentVelocity.every((value) => Number.isFinite(value)));
});
