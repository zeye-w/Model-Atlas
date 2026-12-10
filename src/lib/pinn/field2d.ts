/**
 * 2D Poisson PINN: u(x,y)=sin(πx)sin(πy), ∇²u + 2π²sin(πx)sin(πy)=0,
 * with Dirichlet boundary u=0 on the four edges of [0,1]².
 * First and second partial derivatives are propagated analytically through
 * tanh layers; the reverse pass differentiates losses through u, u_xx, u_yy.
 */
import { Adam, clearGrad, gaussian, makeNet, paramCount, random, zeroGrad, type Grad, type Net } from "./core";

export type BoundaryEdge = "left" | "right" | "bottom" | "top";
export interface FieldPoint { x: number; y: number; u: number }
export interface BoundaryPoint { x: number; y: number; edge: BoundaryEdge }
export interface XYPoint { x: number; y: number }

export interface PinnFieldConfig {
  seed: number; observations: number; collocation: number; boundaryPoints: number;
  noise: number; lambdaPde: number; lambdaBoundary: number; hidden: number; layers: number; lr: number;
}
export const DEFAULT_FIELD_CONFIG: PinnFieldConfig = {
  seed: 17, observations: 24, collocation: 128, boundaryPoints: 64,
  noise: 0.005, lambdaPde: 0.01, lambdaBoundary: 1, hidden: 20, layers: 2, lr: 0.001,
};
export const FIELD_GRID_SIZE = 25;
export const FIELD_HISTORY_EVERY = 25;
export const DEFAULT_FIELD_STEPS = 5000;

export interface FieldProblem {
  observations: FieldPoint[];
  collocation: XYPoint[];
  boundary: BoundaryPoint[];
  lambdaPde: number;
  lambdaBoundary: number;
}
export interface FieldLossParts { data: number; pde: number; boundary: number; total: number }
export interface FieldLayerTrace { values: number[]; dx: number[]; dy: number[]; dxx: number[]; dyy: number[] }
export interface ForwardTrace2D {
  u: number; ux: number; uy: number; uxx: number; uyy: number;
  layers: FieldLayerTrace[];
}
interface Workspace2D {
  a: Float64Array[]; ax: Float64Array[]; ay: Float64Array[]; axx: Float64Array[]; ayy: Float64Array[];
  zX: Float64Array[]; zY: Float64Array[]; zXX: Float64Array[]; zYY: Float64Array[];
  ga: Float64Array[]; gaX: Float64Array[]; gaY: Float64Array[]; gaXX: Float64Array[]; gaYY: Float64Array[];
}
const workspaces = new WeakMap<Net, Workspace2D>();
function workspace(net: Net): Workspace2D {
  let ws = workspaces.get(net);
  if (!ws) {
    const per = () => net.sizes.map((size) => new Float64Array(size));
    ws = {
      a: per(), ax: per(), ay: per(), axx: per(), ayy: per(),
      zX: net.sizes.slice(1).map((n) => new Float64Array(n)),
      zY: net.sizes.slice(1).map((n) => new Float64Array(n)),
      zXX: net.sizes.slice(1).map((n) => new Float64Array(n)),
      zYY: net.sizes.slice(1).map((n) => new Float64Array(n)),
      ga: per(), gaX: per(), gaY: per(), gaXX: per(), gaYY: per(),
    };
    workspaces.set(net, ws);
  }
  return ws;
}

/** Exact output and first/second partial derivatives at (x,y). */
export function forward2D(net: Net, x: number, y: number) {
  if (net.sizes[0] !== 2 || net.sizes[net.sizes.length - 1] !== 1) {
    throw new Error("The 2D field network must have two inputs and one output.");
  }
  const L = net.W.length, ws = workspace(net);
  ws.a[0][0] = x; ws.a[0][1] = y;
  ws.ax[0][0] = 1; ws.ax[0][1] = 0;
  ws.ay[0][0] = 0; ws.ay[0][1] = 1;
  ws.axx[0].fill(0); ws.ayy[0].fill(0);

  for (let l = 0; l < L; l++) {
    const fi = net.sizes[l], fo = net.sizes[l + 1], W = net.W[l], bias = net.b[l];
    const prev = ws.a[l], prevX = ws.ax[l], prevY = ws.ay[l], prevXX = ws.axx[l], prevYY = ws.ayy[l];
    const out = ws.a[l + 1], outX = ws.ax[l + 1], outY = ws.ay[l + 1], outXX = ws.axx[l + 1], outYY = ws.ayy[l + 1];
    const zX = ws.zX[l], zY = ws.zY[l], zXX = ws.zXX[l], zYY = ws.zYY[l];
    const last = l === L - 1;
    for (let j = 0; j < fo; j++) {
      let z = bias[j], dx = 0, dy = 0, dxx = 0, dyy = 0;
      const row = j * fi;
      for (let i = 0; i < fi; i++) {
        const w = W[row + i];
        z += w * prev[i]; dx += w * prevX[i]; dy += w * prevY[i];
        dxx += w * prevXX[i]; dyy += w * prevYY[i];
      }
      zX[j] = dx; zY[j] = dy; zXX[j] = dxx; zYY[j] = dyy;
      if (last) {
        out[j] = z; outX[j] = dx; outY[j] = dy; outXX[j] = dxx; outYY[j] = dyy;
      } else {
        const h = Math.tanh(z), s = 1 - h * h;
        out[j] = h; outX[j] = s * dx; outY[j] = s * dy;
        outXX[j] = s * dxx - 2 * h * s * dx * dx;
        outYY[j] = s * dyy - 2 * h * s * dy * dy;
      }
    }
  }
  return { u: ws.a[L][0], ux: ws.ax[L][0], uy: ws.ay[L][0], uxx: ws.axx[L][0], uyy: ws.ayy[L][0] };
}

/** Return copied layer activations and derivative channels at one coordinate. */
export function inspectForward2D(net: Net, x: number, y: number): ForwardTrace2D {
  const result = forward2D(net, x, y), ws = workspace(net);
  return {
    ...result,
    layers: net.sizes.map((_, layer) => ({
      values: Array.from(ws.a[layer]), dx: Array.from(ws.ax[layer]), dy: Array.from(ws.ay[layer]),
      dxx: Array.from(ws.axx[layer]), dyy: Array.from(ws.ayy[layer]),
    })),
  };
}

/** Accumulate parameter gradients for dL/du, dL/du_xx and dL/du_yy. */
export function backward2D(net: Net, gu: number, guxx: number, guyy: number, g: Grad) {
  const L = net.W.length, ws = workspace(net);
  ws.ga[L][0] = gu; ws.gaX[L][0] = 0; ws.gaY[L][0] = 0;
  ws.gaXX[L][0] = guxx; ws.gaYY[L][0] = guyy;
  for (let l = L - 1; l >= 0; l--) {
    const fi = net.sizes[l], fo = net.sizes[l + 1], W = net.W[l];
    const gz = ws.ga[l + 1], gzX = ws.gaX[l + 1], gzY = ws.gaY[l + 1];
    const gzXX = ws.gaXX[l + 1], gzYY = ws.gaYY[l + 1];
    if (l !== L - 1) {
      const h = ws.a[l + 1], zX = ws.zX[l], zY = ws.zY[l], zXX = ws.zXX[l], zYY = ws.zYY[l];
      for (let j = 0; j < fo; j++) {
        const hj = h[j], s = 1 - hj * hj, dx = zX[j], dy = zY[j];
        const a0 = gz[j], ax = gzX[j], ay = gzY[j], axx = gzXX[j], ayy = gzYY[j];
        gzXX[j] = axx * s; gzYY[j] = ayy * s;
        gzX[j] = ax * s - 4 * axx * hj * s * dx;
        gzY[j] = ay * s - 4 * ayy * hj * s * dy;
        gz[j] = a0 * s - 2 * ax * hj * s * dx - 2 * ay * hj * s * dy
          - axx * (2 * hj * s * zXX[j] + 2 * s * (1 - 3 * hj * hj) * dx * dx)
          - ayy * (2 * hj * s * zYY[j] + 2 * s * (1 - 3 * hj * hj) * dy * dy);
      }
    }
    const prev = ws.a[l], prevX = ws.ax[l], prevY = ws.ay[l], prevXX = ws.axx[l], prevYY = ws.ayy[l];
    const na = ws.ga[l], naX = ws.gaX[l], naY = ws.gaY[l], naXX = ws.gaXX[l], naYY = ws.gaYY[l];
    na.fill(0); naX.fill(0); naY.fill(0); naXX.fill(0); naYY.fill(0);
    const gW = g.W[l], gb = g.b[l];
    for (let j = 0; j < fo; j++) {
      const row = j * fi, c0 = gz[j], cx = gzX[j], cy = gzY[j], cxx = gzXX[j], cyy = gzYY[j];
      gb[j] += c0;
      for (let i = 0; i < fi; i++) {
        gW[row + i] += c0 * prev[i] + cx * prevX[i] + cy * prevY[i] + cxx * prevXX[i] + cyy * prevYY[i];
        const w = W[row + i];
        na[i] += w * c0; naX[i] += w * cx; naY[i] += w * cy; naXX[i] += w * cxx; naYY[i] += w * cyy;
      }
    }
  }
}

export const exactField = (x: number, y: number) => Math.sin(Math.PI * x) * Math.sin(Math.PI * y);
export const poissonSource = (x: number, y: number) => 2 * Math.PI * Math.PI * exactField(x, y);
export const poissonResidual = (f: Pick<ReturnType<typeof forward2D>, "u" | "uxx" | "uyy">, x: number, y: number) =>
  f.uxx + f.uyy + poissonSource(x, y);

export function makeFieldProblem(config: PinnFieldConfig): FieldProblem {
  const rng = random(config.seed ^ 0x2d2d);
  const observations = Array.from({ length: config.observations }, () => {
    const x = 0.05 + 0.9 * rng(), y = 0.05 + 0.9 * rng();
    return { x, y, u: exactField(x, y) + config.noise * gaussian(rng) };
  });
  const collocation = Array.from({ length: config.collocation }, () => ({
    x: 0.015 + 0.97 * rng(), y: 0.015 + 0.97 * rng(),
  }));
  const perEdge = Math.max(2, Math.round(config.boundaryPoints / 4));
  const boundary: BoundaryPoint[] = [];
  for (let i = 0; i < perEdge; i++) {
    const t = i / (perEdge - 1);
    boundary.push(
      { x: 0, y: t, edge: "left" }, { x: 1, y: t, edge: "right" },
      { x: t, y: 0, edge: "bottom" }, { x: t, y: 1, edge: "top" },
    );
  }
  return { observations, collocation, boundary, lambdaPde: config.lambdaPde, lambdaBoundary: config.lambdaBoundary };
}

export type FieldMode = "data" | "pinn";
export function evaluateFieldLoss(net: Net, problem: FieldProblem, mode: FieldMode): FieldLossParts {
  let data = 0, pde = 0, boundary = 0;
  const nData = problem.observations.length;
  for (const point of problem.observations) {
    const f = forward2D(net, point.x, point.y);
    data += (f.u - point.u) ** 2 / nData;
  }
  if (mode === "pinn") {
    const nPde = problem.collocation.length;
    for (const point of problem.collocation) {
      const r = poissonResidual(forward2D(net, point.x, point.y), point.x, point.y);
      pde += problem.lambdaPde * r * r / nPde;
    }
    const nBoundary = problem.boundary.length;
    for (const point of problem.boundary) {
      const u = forward2D(net, point.x, point.y).u;
      boundary += problem.lambdaBoundary * u * u / nBoundary;
    }
  }
  return { data, pde, boundary, total: data + pde + boundary };
}

export function lossAndGradField(net: Net, problem: FieldProblem, mode: FieldMode, into?: Grad) {
  const g = into ?? zeroGrad(net);
  if (into) clearGrad(into);
  let data = 0, pde = 0, boundary = 0;
  const nData = problem.observations.length;
  for (const point of problem.observations) {
    const f = forward2D(net, point.x, point.y), e = f.u - point.u;
    data += e * e / nData;
    backward2D(net, 2 * e / nData, 0, 0, g);
  }
  if (mode === "pinn") {
    const nPde = problem.collocation.length;
    for (const point of problem.collocation) {
      const f = forward2D(net, point.x, point.y), r = poissonResidual(f, point.x, point.y);
      const c = 2 * problem.lambdaPde * r / nPde;
      pde += problem.lambdaPde * r * r / nPde;
      backward2D(net, 0, c, c, g);
    }
    const nBoundary = problem.boundary.length;
    for (const point of problem.boundary) {
      const u = forward2D(net, point.x, point.y).u;
      const c = 2 * problem.lambdaBoundary * u / nBoundary;
      boundary += problem.lambdaBoundary * u * u / nBoundary;
      backward2D(net, c, 0, 0, g);
    }
  }
  return { parts: { data, pde, boundary, total: data + pde + boundary }, grad: g };
}

export interface FieldHistoryPoint { step: number; dataOnly: number; pinn: FieldLossParts; rmseData: number; rmsePinn: number }
export interface EdgeMetric { rms: number; maxAbs: number }
export interface PinnFieldSnapshot {
  step: number; axis: number[]; exact: number[]; dataOnly: number[]; pinn: number[]; residual: number[];
  observations: FieldPoint[]; collocation: XYPoint[]; boundary: BoundaryPoint[]; history: FieldHistoryPoint[];
  rmseData: number; rmsePinn: number; residualRms: number; collocationResidualRms: number; boundaryRms: number;
  boundaryByEdge: Record<BoundaryEdge, EdgeMetric>;
  losses: { dataOnly: FieldLossParts; pinn: FieldLossParts };
  network: { layerSizes: number[]; parameterCount: number; trace: ForwardTrace2D };
}
const FIELD_AXIS = Array.from({ length: FIELD_GRID_SIZE }, (_, i) => i / (FIELD_GRID_SIZE - 1));
const gridRmse = (values: number[], exact: number[]) =>
  Math.sqrt(values.reduce((sum, value, i) => sum + (value - exact[i]) ** 2, 0) / values.length);
const rms = (values: number[]) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / Math.max(1, values.length));

export class PinnFieldSession {
  readonly problem: FieldProblem;
  readonly dataNet: Net;
  readonly pinnNet: Net;
  private optData: Adam;
  private optPinn: Adam;
  private gData: Grad;
  private gPinn: Grad;
  step = 0;
  readonly history: FieldHistoryPoint[] = [];
  private last = { dataOnly: 0, pinn: { data: 0, pde: 0, boundary: 0, total: 0 } };
  private acc = { n: 0, data: 0, pd: 0, pp: 0, pb: 0 };

  constructor(readonly config: PinnFieldConfig) {
    this.problem = makeFieldProblem(config);
    const sizes = [2, ...Array(config.layers).fill(config.hidden), 1];
    this.dataNet = makeNet(sizes, config.seed ^ 0x1101);
    this.pinnNet = makeNet(sizes, config.seed ^ 0x1101);
    this.optData = new Adam(this.dataNet, config.lr);
    this.optPinn = new Adam(this.pinnNet, config.lr);
    this.gData = zeroGrad(this.dataNet);
    this.gPinn = zeroGrad(this.pinnNet);
    this.record();
  }

  trainStep() {
    const d = lossAndGradField(this.dataNet, this.problem, "data", this.gData);
    this.optData.step(this.dataNet, d.grad);
    const p = lossAndGradField(this.pinnNet, this.problem, "pinn", this.gPinn);
    this.optPinn.step(this.pinnNet, p.grad);
    this.step++;
    const a = this.acc;
    a.n++; a.data += d.parts.data; a.pd += p.parts.data; a.pp += p.parts.pde; a.pb += p.parts.boundary;
    if (this.step % FIELD_HISTORY_EVERY === 0) {
      this.last = {
        dataOnly: a.data / a.n,
        pinn: { data: a.pd / a.n, pde: a.pp / a.n, boundary: a.pb / a.n, total: (a.pd + a.pp + a.pb) / a.n },
      };
      this.acc = { n: 0, data: 0, pd: 0, pp: 0, pb: 0 };
      this.record();
    }
  }

  trainSteps(count: number) {
    for (let i = 0; i < Math.max(0, Math.floor(count)); i++) this.trainStep();
  }

  private evaluateGrid() {
    const exact: number[] = [], dataOnly: number[] = [], pinn: number[] = [];
    for (const y of FIELD_AXIS) for (const x of FIELD_AXIS) {
      exact.push(exactField(x, y));
      dataOnly.push(forward2D(this.dataNet, x, y).u);
      pinn.push(forward2D(this.pinnNet, x, y).u);
    }
    return { exact, dataOnly, pinn, rmseData: gridRmse(dataOnly, exact), rmsePinn: gridRmse(pinn, exact) };
  }

  private record() {
    if (this.step === 0) {
      this.last = {
        dataOnly: evaluateFieldLoss(this.dataNet, this.problem, "data").data,
        pinn: evaluateFieldLoss(this.pinnNet, this.problem, "pinn"),
      };
    }
    const grid = this.evaluateGrid();
    this.history.push({ step: this.step, dataOnly: this.last.dataOnly, pinn: this.last.pinn, rmseData: grid.rmseData, rmsePinn: grid.rmsePinn });
  }

  snapshot(): PinnFieldSnapshot {
    const grid = this.evaluateGrid(), residual: number[] = [];
    for (const y of FIELD_AXIS) for (const x of FIELD_AXIS) {
      residual.push(poissonResidual(forward2D(this.pinnNet, x, y), x, y));
    }
    const collocationResiduals = this.problem.collocation.map((point) =>
      poissonResidual(forward2D(this.pinnNet, point.x, point.y), point.x, point.y));
    const edgeValues: Record<BoundaryEdge, number[]> = { left: [], right: [], bottom: [], top: [] };
    for (const point of this.problem.boundary) edgeValues[point.edge].push(forward2D(this.pinnNet, point.x, point.y).u);
    const boundaryByEdge = Object.fromEntries((Object.keys(edgeValues) as BoundaryEdge[]).map((edge) => [
      edge, { rms: rms(edgeValues[edge]), maxAbs: Math.max(0, ...edgeValues[edge].map(Math.abs)) },
    ])) as Record<BoundaryEdge, EdgeMetric>;
    const trace = inspectForward2D(this.pinnNet, 0.5, 0.5);
    return {
      step: this.step, axis: FIELD_AXIS, ...grid, residual,
      observations: this.problem.observations, collocation: this.problem.collocation, boundary: this.problem.boundary,
      history: this.history.slice(), residualRms: rms(residual), collocationResidualRms: rms(collocationResiduals),
      boundaryRms: rms(Object.values(edgeValues).flat()), boundaryByEdge,
      losses: {
        dataOnly: evaluateFieldLoss(this.dataNet, this.problem, "data"),
        pinn: evaluateFieldLoss(this.pinnNet, this.problem, "pinn"),
      },
      network: { layerSizes: [...this.pinnNet.sizes], parameterCount: paramCount(this.pinnNet), trace },
    };
  }
}
