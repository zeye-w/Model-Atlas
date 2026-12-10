import assert from "node:assert/strict";
import test from "node:test";
import { makeDataset, makeNetwork, sampleOrder, sgdStep } from "../src/lib/mlp";
import { createMlpLiveState, reduceMlpLiveState } from "../src/lib/mlp-live";

test("live MLP starts from the same deterministic network and sample as the core MLP engine", () => {
  const state = createMlpLiveState();
  const net = makeNetwork(42, [6], "tanh");
  const data = makeDataset(42);
  const sample = data[sampleOrder(data.length, 42, 0)[0]];
  assert.deepEqual(state.net, net);
  assert.deepEqual(state.trace, sgdStep(net, sample, 0.1));
  assert.equal(state.phase, 0);
  assert.equal(state.updates, 0);
});

test("the phase stepper does not commit parameters until the update phase is completed", () => {
  const initial = createMlpLiveState();
  const forwardStep = reduceMlpLiveState(initial, { type: "next" });
  assert.equal(forwardStep.phase, 1);
  assert.equal(forwardStep.updates, 0);
  assert.deepEqual(forwardStep.net, initial.net);

  const atUpdate = { ...initial, phase: initial.phases.length - 1 };
  const committed = reduceMlpLiveState(atUpdate, { type: "next" });
  assert.equal(committed.phase, 0);
  assert.equal(committed.updates, 1);
  assert.deepEqual(committed.net, atUpdate.trace.after);
  assert.deepEqual(committed.trace.before, atUpdate.trace.after);
  assert.notDeepEqual(committed.net.W, initial.net.W);
});

test("changing the learning rate recalculates the pending update without mutating current weights", () => {
  const initial = createMlpLiveState();
  const changed = reduceMlpLiveState(initial, { type: "rate", rate: 0.2 });
  assert.deepEqual(changed.net, initial.net);
  assert.deepEqual(changed.trace.before, initial.net);
  assert.equal(changed.trace.rate, 0.2);
  assert.notDeepEqual(changed.trace.after.W, initial.trace.after.W);
  assert.deepEqual(changed.trace.gradW, initial.trace.gradW);
});

test("resetting depth, width, activation and seed creates a new reproducible architecture", () => {
  const initial = createMlpLiveState();
  const reset = reduceMlpLiveState(initial, {
    type: "reset",
    config: { seed: 7, rate: 0.05, width: 4, layers: 2, activation: "relu" },
  });
  assert.equal(reset.activation, "relu");
  assert.equal(reset.layers, 2);
  assert.equal(reset.width, 4);
  assert.equal(reset.phases.length, 10);
  assert.deepEqual(reset.net.W.map((layer) => [layer.length, layer[0].length]), [[4, 2], [4, 4], [2, 4]]);
  assert.equal(reset.updates, 0);
  assert.equal(reset.phase, 0);
});
