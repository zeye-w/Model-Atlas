import assert from "node:assert/strict";
import test from "node:test";
import { makeNet, zeroGrad } from "../src/lib/pinn/core";
import {
  AcousticWaveSession, DEFAULT_WAVE_CONFIG, backwardWave, forwardWave, lossAndGradWave,
  makeWaveProblem, rickerWavelet, spongeDamping, waveResidual,
} from "../src/lib/pinn/wave3d";

const close = (actual: number, expected: number, tolerance: number, label: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    label + ": expected " + expected + ", received " + actual);

test("the Ricker source is centred at its peak time and the sponge increases toward the edges", () => {
  const frequency = 4, peakTime = 1.5 / frequency;
  close(rickerWavelet(peakTime, frequency), 1, 1e-12, "Ricker peak");
  assert.ok(Math.abs(rickerWavelet(0, frequency)) < 0.01);
  assert.equal(spongeDamping(0.5, 0.5), 0);
  assert.ok(spongeDamping(0.1, 0.5) > spongeDamping(0.2, 0.5));
  close(spongeDamping(0, 0.5), 20, 1e-12, "maximum sponge damping");
});

test("the FDTD reference is CFL-stable, finite, initially zero and fixed at the outer boundary", () => {
  const config = { ...DEFAULT_WAVE_CONFIG, duration: 0.5 };
  const problem = makeWaveProblem(config);
  assert.ok(config.velocity * problem.dt / (1 / (problem.gridSize - 1)) < 1 / Math.sqrt(2));
  assert.equal(problem.frames.length, problem.times.length);
  assert.ok(problem.fieldScale > 0);
  assert.ok(problem.frames[0].every((value) => value === 0));
  const last = problem.frames[problem.frames.length - 1], n = problem.gridSize;
  let interiorMax = 0;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    interiorMax = Math.max(interiorMax, Math.abs(last[y * n + x]));
  }
  assert.ok(interiorMax > 0);
  for (let i = 0; i < n; i++) {
    assert.equal(last[i], 0);
    assert.equal(last[(n - 1) * n + i], 0);
    assert.equal(last[i * n], 0);
    assert.equal(last[i * n + n - 1], 0);
  }
});

test("forward-mode spatial and physical-time derivatives match finite differences", () => {
  const net = makeNet([3, 6, 5, 1], 41);
  const x = 0.37, y = 0.61, t = 0.42, duration = 0.9, h = 1e-4;
  const f = forwardWave(net, x, y, t, duration);
  const xp = forwardWave(net, x + h, y, t, duration).u;
  const xm = forwardWave(net, x - h, y, t, duration).u;
  const yp = forwardWave(net, x, y + h, t, duration).u;
  const ym = forwardWave(net, x, y - h, t, duration).u;
  const tp = forwardWave(net, x, y, t + h, duration).u;
  const tm = forwardWave(net, x, y, t - h, duration).u;
  close(f.ux, (xp - xm) / (2 * h), 2e-6, "u_x");
  close(f.uy, (yp - ym) / (2 * h), 2e-6, "u_y");
  close(f.ut, (tp - tm) / (2 * h), 2e-6, "u_t");
  close(f.uxx, (xp - 2 * f.u + xm) / (h * h), 2e-3, "u_xx");
  close(f.uyy, (yp - 2 * f.u + ym) / (h * h), 2e-3, "u_yy");
  close(f.utt, (tp - 2 * f.u + tm) / (h * h), 2e-3, "u_tt");
});

test("reverse-mode gradients through u, u_t and all three second derivatives match finite differences", () => {
  const net = makeNet([3, 5, 4, 1], 43);
  const x = 0.43, y = 0.28, t = 0.31, duration = 0.9;
  const adjoint = { u: 0.31, ut: -0.23, uxx: 0.19, uyy: -0.14, utt: 0.27 };
  const value = () => {
    const f = forwardWave(net, x, y, t, duration);
    return adjoint.u! * f.u + adjoint.ut! * f.ut + adjoint.uxx! * f.uxx
      + adjoint.uyy! * f.uyy + adjoint.utt! * f.utt;
  };
  const grad = zeroGrad(net);
  forwardWave(net, x, y, t, duration);
  backwardWave(net, adjoint, duration, grad);
  const eps = 1e-6;
  for (const [layer, index] of [[0, 1], [1, 7], [2, 2]]) {
    const weights = net.W[layer], old = weights[index];
    weights[index] = old + eps; const up = value();
    weights[index] = old - eps; const down = value();
    weights[index] = old;
    close(grad.W[layer][index], (up - down) / (2 * eps), 3e-5, "W" + layer + "[" + index + "]");
  }
  const biases = net.b[1], oldBias = biases[2];
  biases[2] = oldBias + eps; const upBias = value();
  biases[2] = oldBias - eps; const downBias = value();
  biases[2] = oldBias;
  close(grad.b[1][2], (upBias - downBias) / (2 * eps), 3e-5, "b1[2]");
});

test("the composite wave PINN loss gradient matches finite differences", () => {
  const config = {
    ...DEFAULT_WAVE_CONFIG, observations: 5, collocation: 8, boundaryPoints: 8,
    initialPoints: 6, hidden: 4, layers: 1, duration: 0.45,
  };
  const problem = makeWaveProblem(config), net = makeNet([3, 4, 1], 47);
  const { grad } = lossAndGradWave(net, problem, "pinn");
  const total = () => lossAndGradWave(net, problem, "pinn").parts.total;
  const eps = 1e-6;
  for (const [layer, index] of [[0, 0], [0, 7], [1, 2]]) {
    const weights = net.W[layer], old = weights[index];
    weights[index] = old + eps; const up = total();
    weights[index] = old - eps; const down = total();
    weights[index] = old;
    close(grad.W[layer][index], (up - down) / (2 * eps), 5e-5, "loss W" + layer + "[" + index + "]");
  }
});

test("the acoustic session exposes reference, prediction, residual and constraint diagnostics", () => {
  const config = {
    ...DEFAULT_WAVE_CONFIG, observations: 8, collocation: 12, boundaryPoints: 8,
    initialPoints: 8, hidden: 5, layers: 1, duration: 0.45,
  };
  const session = new AcousticWaveSession(config), initial = session.snapshot(5);
  assert.equal(initial.axis.length, 25);
  assert.equal(initial.reference.length, 625);
  assert.equal(initial.pinn.length, 625);
  assert.equal(initial.residual.length, 625);
  assert.equal(initial.observations.length, 8);
  assert.equal(initial.network.layerSizes[0], 3);
  assert.equal(initial.network.trace.layers.length, 3);
  assert.ok(Number.isFinite(initial.centreResidual));
  assert.ok(Number.isFinite(initial.losses.pinn.total));
  session.trainSteps(25);
  const trained = session.snapshot(5);
  assert.equal(trained.step, 25);
  assert.equal(trained.history.length, 2);
  assert.notDeepEqual(trained.pinn, initial.pinn);
  assert.ok(Number.isFinite(waveResidual(trained.network.trace, 0.5, 0.5, trained.time, session.problem)));
});
