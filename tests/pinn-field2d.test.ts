import assert from "node:assert/strict";
import test from "node:test";
import { makeNet, zeroGrad } from "../src/lib/pinn/core";
import {
  DEFAULT_FIELD_CONFIG, PinnFieldSession, backward2D, exactField, forward2D,
  lossAndGradField, makeFieldProblem,
} from "../src/lib/pinn/field2d";

const close = (actual: number, expected: number, tolerance: number, label: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    label + ": expected " + expected + ", received " + actual);

test("the analytic Poisson field satisfies the PDE and all four Dirichlet edges", () => {
  const h = 1e-4;
  for (const [x, y] of [[0.2, 0.3], [0.5, 0.5], [0.8, 0.65]]) {
    const u = exactField(x, y);
    const uxx = (exactField(x + h, y) - 2 * u + exactField(x - h, y)) / (h * h);
    const uyy = (exactField(x, y + h) - 2 * u + exactField(x, y - h)) / (h * h);
    assert.ok(Math.abs(uxx + uyy + 2 * Math.PI * Math.PI * u) < 1e-5);
  }
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    close(exactField(0, t), 0, 1e-12, "left edge");
    close(exactField(1, t), 0, 1e-12, "right edge");
    close(exactField(t, 0), 0, 1e-12, "bottom edge");
    close(exactField(t, 1), 0, 1e-12, "top edge");
  }
});

test("forward-mode first and second partial derivatives match finite differences", () => {
  const net = makeNet([2, 6, 5, 1], 19);
  const x = 0.37, y = 0.61, h = 1e-4;
  const f = forward2D(net, x, y);
  const xp = forward2D(net, x + h, y).u, xm = forward2D(net, x - h, y).u;
  const yp = forward2D(net, x, y + h).u, ym = forward2D(net, x, y - h).u;
  close(f.ux, (xp - xm) / (2 * h), 2e-6, "u_x");
  close(f.uy, (yp - ym) / (2 * h), 2e-6, "u_y");
  close(f.uxx, (xp - 2 * f.u + xm) / (h * h), 2e-3, "u_xx");
  close(f.uyy, (yp - 2 * f.u + ym) / (h * h), 2e-3, "u_yy");
});

test("backward-mode parameter gradients for u, u_xx and u_yy match finite differences", () => {
  const net = makeNet([2, 5, 4, 1], 23);
  const x = 0.43, y = 0.28, coefficients = [0.7, -0.4, 0.25] as const;
  const value = () => {
    const f = forward2D(net, x, y);
    return coefficients[0] * f.u + coefficients[1] * f.uxx + coefficients[2] * f.uyy;
  };
  const grad = zeroGrad(net);
  forward2D(net, x, y);
  backward2D(net, coefficients[0], coefficients[1], coefficients[2], grad);
  const eps = 1e-6;
  for (const [layer, index] of [[0, 1], [1, 7], [2, 2]]) {
    const weights = net.W[layer], old = weights[index];
    weights[index] = old + eps; const up = value();
    weights[index] = old - eps; const down = value();
    weights[index] = old;
    close(grad.W[layer][index], (up - down) / (2 * eps), 2e-5, "W" + layer + "[" + index + "]");
  }
  const biases = net.b[1], oldBias = biases[2];
  biases[2] = oldBias + eps; const upBias = value();
  biases[2] = oldBias - eps; const downBias = value();
  biases[2] = oldBias;
  close(grad.b[1][2], (upBias - downBias) / (2 * eps), 2e-5, "b1[2]");
});

test("the composite PDE, observation and boundary loss gradient matches finite differences", () => {
  const config = { ...DEFAULT_FIELD_CONFIG, observations: 5, collocation: 7, boundaryPoints: 16, hidden: 4, layers: 1 };
  const problem = makeFieldProblem(config);
  const net = makeNet([2, 4, 1], 31);
  const { grad } = lossAndGradField(net, problem, "pinn");
  const total = () => lossAndGradField(net, problem, "pinn").parts.total;
  const eps = 1e-6;
  for (const [layer, index] of [[0, 0], [0, 5], [1, 2]]) {
    const weights = net.W[layer], old = weights[index];
    weights[index] = old + eps; const up = total();
    weights[index] = old - eps; const down = total();
    weights[index] = old;
    close(grad.W[layer][index], (up - down) / (2 * eps), 3e-5, "loss W" + layer + "[" + index + "]");
  }
});

test("the field session exposes a real 2D grid, boundary diagnostics and a live network trace", () => {
  const config = { ...DEFAULT_FIELD_CONFIG, observations: 8, collocation: 12, boundaryPoints: 16, hidden: 5, layers: 2 };
  const session = new PinnFieldSession(config);
  const initial = session.snapshot();
  assert.equal(initial.axis.length, 25);
  assert.equal(initial.pinn.length, 625);
  assert.equal(initial.residual.length, 625);
  assert.equal(initial.observations.length, 8);
  assert.equal(initial.collocation.length, 12);
  assert.equal(initial.boundary.length, 16);
  assert.deepEqual(initial.network.layerSizes, [2, 5, 5, 1]);
  assert.ok(initial.network.parameterCount > 0);
  assert.equal(initial.network.trace.layers.length, 4);
  assert.ok(Math.abs(initial.boundaryRms - Math.sqrt(initial.boundaryByEdge.left.rms ** 2
    + initial.boundaryByEdge.right.rms ** 2
    + initial.boundaryByEdge.bottom.rms ** 2
    + initial.boundaryByEdge.top.rms ** 2) / 2) < 1e-12);
  session.trainSteps(25);
  const trained = session.snapshot();
  assert.equal(trained.step, 25);
  assert.equal(trained.history.length, 2);
  assert.notDeepEqual(trained.pinn, initial.pinn);
  assert.ok(Number.isFinite(trained.losses.pinn.total));
});
