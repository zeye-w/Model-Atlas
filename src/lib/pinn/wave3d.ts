/**
 * 2D acoustic-wave PINN in (x, y, t):
 *   u_tt + 2 sigma(x,y) u_t - c^2 (u_xx + u_yy) = s(x,y,t)
 *
 * A deterministic FDTD solver supplies an independent reference wavefield.
 * The sponge layer is a quadratic damping profile near the outer boundary;
 * it is not a perfectly matched layer (PML).
 *
 * The MLP uses normalized time tau=t/T. Exact first and diagonal second
 * derivatives are propagated through tanh layers; the reverse pass computes
 * parameter gradients for u, u_x, u_y, u_t, u_xx, u_yy and u_tt.
 */
import {
  Adam, clearGrad, gaussian, makeNet, paramCount, random, zeroGrad,
  type Grad, type Net,
} from "./core";

export type WaveBoundaryEdge = "left" | "right" | "bottom" | "top";
export interface WavePoint { x: number; y: number; t: number; u: number }
export interface WaveCollocationPoint { x: number; y: number; t: number }
export interface WaveBoundaryPoint { x: number; y: number; t: number; edge: WaveBoundaryEdge }
export interface WaveInitialPoint { x: number; y: number }

export interface AcousticWaveConfig {
  seed: number;
  observations: number;
  collocation: number;
  boundaryPoints: number;
  initialPoints: number;
  noise: number;
  lambdaPde: number;
  lambdaBoundary: number;
  lambdaInitial: number;
  hidden: number;
  layers: number;
  lr: number;
  velocity: number;
  frequency: number;
  duration: number;
}
export const DEFAULT_WAVE_CONFIG: AcousticWaveConfig = {
  seed: 29, observations: 72, collocation: 192, boundaryPoints: 64, initialPoints: 64,
  noise: 0.005, lambdaPde: 0.2, lambdaBoundary: 1, lambdaInitial: 1,
  hidden: 18, layers: 2, lr: 0.001, velocity: 1, frequency: 4, duration: 0.9,
};
export const FDTD_GRID_SIZE = 49;
export const WAVE_GRID_SIZE = 25;
export const WAVE_HISTORY_EVERY = 25;
export const DEFAULT_WAVE_STEPS = 2500;
export const WAVE_SOURCE_AMPLITUDE = 50;
export const WAVE_SOURCE_SIGMA = 0.05;
export const WAVE_SPONGE_THICKNESS = 0.16;
export const WAVE_SPONGE_MAX = 20;
const FDTD_CFL = 0.45;

export interface WaveLossParts {
  data: number; pde: number; initial: number; boundary: number; total: number;
}
export interface WaveLayerTrace {
  values: number[]; dx: number[]; dy: number[]; dt: number[];
  dxx: number[]; dyy: number[]; dtt: number[];
}
export interface ForwardWaveTrace {
  u: number; ux: number; uy: number; ut: number; uxx: number; uyy: number; utt: number;
  layers: WaveLayerTrace[];
}
export interface WaveHistoryPoint {
  step: number; dataOnly: number; pinn: WaveLossParts; rmseData: number; rmsePinn: number;
}
export interface WaveEdgeMetric { rms: number; maxAbs: number }
export interface AcousticWaveSnapshot {
  step: number;
  timeIndex: number;
  time: number;
  duration: number;
  dt: number;
  totalFrames: number;
  axis: number[];
  reference: number[];
  dataOnly: number[];
  pinn: number[];
  residual: number[];
  error: number[];
  observations: WavePoint[];
  observationsAtTime: { x: number; y: number }[];
  collocationAtTime: { x: number; y: number }[];
  source: { x: number; y: number };
  fieldScale: number;
  residualRms: number;
  centreResidual: number;
  collocationResidualRms: number;
  rmseData: number;
  rmsePinn: number;
  initialDisplacementRms: number;
  initialVelocityRms: number;
  boundaryRms: number;
  boundaryByEdge: Record<WaveBoundaryEdge, WaveEdgeMetric>;
  losses: { dataOnly: WaveLossParts; pinn: WaveLossParts };
  history: WaveHistoryPoint[];
  network: { layerSizes: number[]; parameterCount: number; trace: ForwardWaveTrace };
}

interface Workspace3D {
  a: Float64Array[]; ax: Float64Array[]; ay: Float64Array[]; at: Float64Array[];
  axx: Float64Array[]; ayy: Float64Array[]; att: Float64Array[];
  zX: Float64Array[]; zY: Float64Array[]; zT: Float64Array[];
  zXX: Float64Array[]; zYY: Float64Array[]; zTT: Float64Array[];
  ga: Float64Array[]; gaX: Float64Array[]; gaY: Float64Array[]; gaT: Float64Array[];
  gaXX: Float64Array[]; gaYY: Float64Array[]; gaTT: Float64Array[];
}
const workspaces = new WeakMap<Net, Workspace3D>();
function workspace(net: Net): Workspace3D {
  let ws = workspaces.get(net);
  if (!ws) {
    const per = () => net.sizes.map((n) => new Float64Array(n));
    const perLayer = () => net.sizes.slice(1).map((n) => new Float64Array(n));
    ws = {
      a: per(), ax: per(), ay: per(), at: per(), axx: per(), ayy: per(), att: per(),
      zX: perLayer(), zY: perLayer(), zT: perLayer(), zXX: perLayer(), zYY: perLayer(), zTT: perLayer(),
      ga: per(), gaX: per(), gaY: per(), gaT: per(), gaXX: per(), gaYY: per(), gaTT: per(),
    };
    workspaces.set(net, ws);
  }
  return ws;
}

/** Forward-mode derivatives with respect to the three network inputs. */
export function forward3D(net: Net, x: number, y: number, tau: number) {
  if (net.sizes[0] !== 3 || net.sizes[net.sizes.length - 1] !== 1) {
    throw new Error("The acoustic wave network must have three inputs and one output.");
  }
  const L = net.W.length, ws = workspace(net);
  ws.a[0][0] = x; ws.a[0][1] = y; ws.a[0][2] = tau;
  ws.ax[0][0] = 1; ws.ax[0][1] = 0; ws.ax[0][2] = 0;
  ws.ay[0][0] = 0; ws.ay[0][1] = 1; ws.ay[0][2] = 0;
  ws.at[0][0] = 0; ws.at[0][1] = 0; ws.at[0][2] = 1;
  ws.axx[0].fill(0); ws.ayy[0].fill(0); ws.att[0].fill(0);

  for (let l = 0; l < L; l++) {
    const fi = net.sizes[l], fo = net.sizes[l + 1], W = net.W[l], bias = net.b[l];
    const prev = ws.a[l], prevX = ws.ax[l], prevY = ws.ay[l], prevT = ws.at[l];
    const prevXX = ws.axx[l], prevYY = ws.ayy[l], prevTT = ws.att[l];
    const out = ws.a[l + 1], outX = ws.ax[l + 1], outY = ws.ay[l + 1], outT = ws.at[l + 1];
    const outXX = ws.axx[l + 1], outYY = ws.ayy[l + 1], outTT = ws.att[l + 1];
    const zX = ws.zX[l], zY = ws.zY[l], zT = ws.zT[l];
    const zXX = ws.zXX[l], zYY = ws.zYY[l], zTT = ws.zTT[l];
    const last = l === L - 1;
    for (let j = 0; j < fo; j++) {
      let z = bias[j], dx = 0, dy = 0, dt = 0, dxx = 0, dyy = 0, dtt = 0;
      const row = j * fi;
      for (let i = 0; i < fi; i++) {
        const w = W[row + i];
        z += w * prev[i];
        dx += w * prevX[i]; dy += w * prevY[i]; dt += w * prevT[i];
        dxx += w * prevXX[i]; dyy += w * prevYY[i]; dtt += w * prevTT[i];
      }
      zX[j] = dx; zY[j] = dy; zT[j] = dt;
      zXX[j] = dxx; zYY[j] = dyy; zTT[j] = dtt;
      if (last) {
        out[j] = z; outX[j] = dx; outY[j] = dy; outT[j] = dt;
        outXX[j] = dxx; outYY[j] = dyy; outTT[j] = dtt;
      } else {
        const h = Math.tanh(z), s = 1 - h * h;
        out[j] = h;
        outX[j] = s * dx; outY[j] = s * dy; outT[j] = s * dt;
        outXX[j] = s * dxx - 2 * h * s * dx * dx;
        outYY[j] = s * dyy - 2 * h * s * dy * dy;
        outTT[j] = s * dtt - 2 * h * s * dt * dt;
      }
    }
  }
  return {
    u: ws.a[L][0], ux: ws.ax[L][0], uy: ws.ay[L][0], ut: ws.at[L][0],
    uxx: ws.axx[L][0], uyy: ws.ayy[L][0], utt: ws.att[L][0],
  };
}

/** Convert derivatives in normalized time tau=t/duration to physical time. */
export function forwardWave(net: Net, x: number, y: number, t: number, duration: number) {
  const f = forward3D(net, x, y, t / duration);
  return { ...f, ut: f.ut / duration, utt: f.utt / (duration * duration) };
}

export function inspectForwardWave(net: Net, x: number, y: number, t: number, duration: number): ForwardWaveTrace {
  const f = forward3D(net, x, y, t / duration), ws = workspace(net);
  return {
    u: f.u, ux: f.ux, uy: f.uy, ut: f.ut / duration,
    uxx: f.uxx, uyy: f.uyy, utt: f.utt / (duration * duration),
    layers: net.sizes.map((_, layer) => ({
      values: Array.from(ws.a[layer]), dx: Array.from(ws.ax[layer]), dy: Array.from(ws.ay[layer]),
      dt: Array.from(ws.at[layer], (v) => v / duration),
      dxx: Array.from(ws.axx[layer]), dyy: Array.from(ws.ayy[layer]),
      dtt: Array.from(ws.att[layer], (v) => v / (duration * duration)),
    })),
  };
}

/** Reverse-mode parameter gradients for the output and diagonal derivatives. */
export function backward3D(
  net: Net,
  gu: number, gux: number, guy: number, gut: number,
  guxx: number, guyy: number, gutt: number,
  g: Grad,
) {
  const L = net.W.length, ws = workspace(net);
  ws.ga[L][0] = gu; ws.gaX[L][0] = gux; ws.gaY[L][0] = guy; ws.gaT[L][0] = gut;
  ws.gaXX[L][0] = guxx; ws.gaYY[L][0] = guyy; ws.gaTT[L][0] = gutt;
  for (let l = L - 1; l >= 0; l--) {
    const fi = net.sizes[l], fo = net.sizes[l + 1], W = net.W[l];
    const gz = ws.ga[l + 1], gzX = ws.gaX[l + 1], gzY = ws.gaY[l + 1], gzT = ws.gaT[l + 1];
    const gzXX = ws.gaXX[l + 1], gzYY = ws.gaYY[l + 1], gzTT = ws.gaTT[l + 1];
    if (l !== L - 1) {
      const h = ws.a[l + 1];
      const axes = [
        [gzX, gzXX, ws.zX[l], ws.zXX[l]],
        [gzY, gzYY, ws.zY[l], ws.zYY[l]],
        [gzT, gzTT, ws.zT[l], ws.zTT[l]],
      ];
      for (let j = 0; j < fo; j++) {
        const hj = h[j], s = 1 - hj * hj, a0 = gz[j];
        let zAdjoint = a0 * s;
        for (const [gFirst, gSecond, zFirst, zSecond] of axes) {
          const first = gFirst[j], second = gSecond[j], d1 = zFirst[j], d2 = zSecond[j];
          gSecond[j] = second * s;
          gFirst[j] = first * s - 4 * second * hj * s * d1;
          zAdjoint += -2 * first * hj * s * d1
            - second * (2 * hj * s * d2 + 2 * s * (1 - 3 * hj * hj) * d1 * d1);
        }
        gz[j] = zAdjoint;
      }
    }
    const prev = ws.a[l], prevX = ws.ax[l], prevY = ws.ay[l], prevT = ws.at[l];
    const prevXX = ws.axx[l], prevYY = ws.ayy[l], prevTT = ws.att[l];
    const na = ws.ga[l], naX = ws.gaX[l], naY = ws.gaY[l], naT = ws.gaT[l];
    const naXX = ws.gaXX[l], naYY = ws.gaYY[l], naTT = ws.gaTT[l];
    na.fill(0); naX.fill(0); naY.fill(0); naT.fill(0);
    naXX.fill(0); naYY.fill(0); naTT.fill(0);
    const gW = g.W[l], gb = g.b[l];
    for (let j = 0; j < fo; j++) {
      const row = j * fi, c0 = gz[j], cx = gzX[j], cy = gzY[j], ct = gzT[j];
      const cxx = gzXX[j], cyy = gzYY[j], ctt = gzTT[j];
      gb[j] += c0;
      for (let i = 0; i < fi; i++) {
        gW[row + i] += c0 * prev[i] + cx * prevX[i] + cy * prevY[i] + ct * prevT[i]
          + cxx * prevXX[i] + cyy * prevYY[i] + ctt * prevTT[i];
        const w = W[row + i];
        na[i] += w * c0; naX[i] += w * cx; naY[i] += w * cy; naT[i] += w * ct;
        naXX[i] += w * cxx; naYY[i] += w * cyy; naTT[i] += w * ctt;
      }
    }
  }
}

export interface WaveAdjoint {
  u?: number; ux?: number; uy?: number; ut?: number; uxx?: number; uyy?: number; utt?: number;
}
export function backwardWave(net: Net, adjoint: WaveAdjoint, duration: number, g: Grad) {
  backward3D(
    net, adjoint.u ?? 0, adjoint.ux ?? 0, adjoint.uy ?? 0, (adjoint.ut ?? 0) / duration,
    adjoint.uxx ?? 0, adjoint.uyy ?? 0, (adjoint.utt ?? 0) / (duration * duration), g,
  );
}

export const rickerWavelet = (t: number, frequency: number) => {
  const a = Math.PI * frequency * (t - 1.5 / frequency);
  return (1 - 2 * a * a) * Math.exp(-a * a);
};
export const sourceProfile = (x: number, y: number) =>
  Math.exp(-((x - 0.5) ** 2 + (y - 0.5) ** 2) / (2 * WAVE_SOURCE_SIGMA ** 2));
export const spongeDamping = (x: number, y: number) => {
  const edgeDistance = Math.min(x, 1 - x, y, 1 - y);
  const depth = Math.max(0, WAVE_SPONGE_THICKNESS - edgeDistance);
  return WAVE_SPONGE_MAX * (depth / WAVE_SPONGE_THICKNESS) ** 2;
};

export interface WaveProblem {
  config: AcousticWaveConfig;
  observations: WavePoint[];
  collocation: WaveCollocationPoint[];
  boundary: WaveBoundaryPoint[];
  initial: WaveInitialPoint[];
  frames: Float32Array[];
  times: number[];
  dt: number;
  fieldScale: number;
  sourceAmplitude: number;
  gridSize: number;
}

function runFDTD(config: AcousticWaveConfig) {
  const n = FDTD_GRID_SIZE, dx = 1 / (n - 1);
  const dt = FDTD_CFL * dx / (config.velocity * Math.SQRT2);
  const steps = Math.max(2, Math.floor(config.duration / dt));
  const times = Array.from({ length: steps + 1 }, (_, i) => i * dt);
  const count = n * n, invDx2 = 1 / (dx * dx);
  let previous = new Float64Array(count), current = new Float64Array(count);
  const damping = new Float64Array(count), source = new Float64Array(count);
  for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
    const x = ix * dx, y = iy * dx, index = iy * n + ix;
    damping[index] = spongeDamping(x, y);
    source[index] = sourceProfile(x, y);
  }
  const frames: Float32Array[] = [Float32Array.from(current)];
  let fieldScale = 0;
  for (let step = 1; step <= steps; step++) {
    const t = times[step - 1], wavelet = rickerWavelet(t, config.frequency);
    const next = new Float64Array(count);
    for (let iy = 1; iy < n - 1; iy++) for (let ix = 1; ix < n - 1; ix++) {
      const index = iy * n + ix;
      const lap = (current[index - 1] + current[index + 1] + current[index - n] + current[index + n]
        - 4 * current[index]) * invDx2;
      const sigma = damping[index];
      next[index] = (2 * current[index] - (1 - sigma * dt) * previous[index]
        + dt * dt * (config.velocity * config.velocity * lap
          + WAVE_SOURCE_AMPLITUDE * source[index] * wavelet)) / (1 + sigma * dt);
    }
    previous = current; current = next;
    const frame = Float32Array.from(current);
    for (let i = 0; i < count; i++) fieldScale = Math.max(fieldScale, Math.abs(frame[i]));
    frames.push(frame);
  }
  return { frames, times, dt, fieldScale: Math.max(fieldScale, 1e-8), gridSize: n };
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const sampleFrame = (frame: Float32Array, n: number, x: number, y: number) => {
  const gx = clamp(x, 0, 1) * (n - 1), gy = clamp(y, 0, 1) * (n - 1);
  const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(n - 1, x0 + 1), y1 = Math.min(n - 1, y0 + 1);
  const fx = gx - x0, fy = gy - y0;
  const a = frame[y0 * n + x0] * (1 - fx) + frame[y0 * n + x1] * fx;
  const b = frame[y1 * n + x0] * (1 - fx) + frame[y1 * n + x1] * fx;
  return a * (1 - fy) + b * fy;
};

export function makeWaveProblem(config: AcousticWaveConfig): WaveProblem {
  const fdtd = runFDTD(config), rng = random(config.seed ^ 0x3d3d);
  const observations: WavePoint[] = Array.from({ length: config.observations }, () => {
    const ix = 1 + Math.floor(rng() * (fdtd.gridSize - 2));
    const iy = 1 + Math.floor(rng() * (fdtd.gridSize - 2));
    const frameIndex = Math.floor(rng() * fdtd.frames.length);
    return {
      x: ix / (fdtd.gridSize - 1), y: iy / (fdtd.gridSize - 1), t: fdtd.times[frameIndex],
      u: fdtd.frames[frameIndex][iy * fdtd.gridSize + ix] / fdtd.fieldScale + config.noise * gaussian(rng),
    };
  });
  const sourceTime = 1.5 / config.frequency;
  const collocation: WaveCollocationPoint[] = Array.from({ length: config.collocation }, (_, i) => {
    const bucket = i % 4;
    if (bucket === 2) return {
      x: clamp(0.5 + 0.09 * gaussian(rng), 0.015, 0.985),
      y: clamp(0.5 + 0.09 * gaussian(rng), 0.015, 0.985),
      t: clamp(sourceTime + 0.11 * gaussian(rng), 0, fdtd.times[fdtd.times.length - 1]),
    };
    if (bucket === 3) return {
      x: 0.015 + 0.97 * rng(), y: 0.015 + 0.97 * rng(),
      t: sourceTime + rng() * Math.max(0, fdtd.times[fdtd.times.length - 1] - sourceTime),
    };
    return { x: 0.015 + 0.97 * rng(), y: 0.015 + 0.97 * rng(), t: rng() * fdtd.times[fdtd.times.length - 1] };
  });
  const perEdge = Math.max(2, Math.round(config.boundaryPoints / 4));
  const boundary: WaveBoundaryPoint[] = [];
  for (let i = 0; i < perEdge; i++) {
    const along = i / (perEdge - 1), t = rng() * fdtd.times[fdtd.times.length - 1];
    boundary.push(
      { x: 0, y: along, t, edge: "left" }, { x: 1, y: along, t, edge: "right" },
      { x: along, y: 0, t, edge: "bottom" }, { x: along, y: 1, t, edge: "top" },
    );
  }
  const initial: WaveInitialPoint[] = Array.from({ length: config.initialPoints }, () => ({
    x: 0.03 + 0.94 * rng(), y: 0.03 + 0.94 * rng(),
  }));
  return {
    config, observations, collocation, boundary, initial,
    frames: fdtd.frames, times: fdtd.times, dt: fdtd.dt, fieldScale: fdtd.fieldScale,
    sourceAmplitude: WAVE_SOURCE_AMPLITUDE, gridSize: fdtd.gridSize,
  };
}

export const waveResidual = (
  f: Pick<ReturnType<typeof forwardWave>, "ut" | "uxx" | "uyy" | "utt">,
  x: number, y: number, t: number, problem: WaveProblem,
) => {
  const { config, fieldScale, sourceAmplitude } = problem;
  const dampedAcceleration = f.utt + 2 * spongeDamping(x, y) * f.ut
    - config.velocity * config.velocity * (f.uxx + f.uyy);
  return fieldScale / sourceAmplitude * dampedAcceleration
    - sourceProfile(x, y) * rickerWavelet(t, config.frequency);
};

export type WaveMode = "data" | "pinn";
export function evaluateWaveLoss(net: Net, problem: WaveProblem, mode: WaveMode): WaveLossParts {
  const { config } = problem;
  let data = 0, pde = 0, initial = 0, boundary = 0;
  const nData = problem.observations.length;
  for (const point of problem.observations) {
    const u = forwardWave(net, point.x, point.y, point.t, config.duration).u;
    data += (u - point.u) ** 2 / nData;
  }
  if (mode === "pinn") {
    const nPde = problem.collocation.length;
    for (const point of problem.collocation) {
      const r = waveResidual(forwardWave(net, point.x, point.y, point.t, config.duration),
        point.x, point.y, point.t, problem);
      pde += config.lambdaPde * r * r / nPde;
    }
    const nInitial = problem.initial.length;
    for (const point of problem.initial) {
      const f = forwardWave(net, point.x, point.y, 0, config.duration);
      initial += config.lambdaInitial * (f.u * f.u + (config.duration * f.ut) ** 2) / nInitial;
    }
    const nBoundary = problem.boundary.length;
    for (const point of problem.boundary) {
      const u = forwardWave(net, point.x, point.y, point.t, config.duration).u;
      boundary += config.lambdaBoundary * u * u / nBoundary;
    }
  }
  return { data, pde, initial, boundary, total: data + pde + initial + boundary };
}

export function lossAndGradWave(net: Net, problem: WaveProblem, mode: WaveMode, into?: Grad) {
  const g = into ?? zeroGrad(net);
  if (into) clearGrad(into);
  const { config, fieldScale, sourceAmplitude } = problem;
  let data = 0, pde = 0, initial = 0, boundary = 0;
  const nData = problem.observations.length;
  for (const point of problem.observations) {
    const f = forwardWave(net, point.x, point.y, point.t, config.duration), e = f.u - point.u;
    data += e * e / nData;
    backwardWave(net, { u: 2 * e / nData }, config.duration, g);
  }
  if (mode === "pinn") {
    const nPde = problem.collocation.length, scale = fieldScale / sourceAmplitude;
    for (const point of problem.collocation) {
      const f = forwardWave(net, point.x, point.y, point.t, config.duration);
      const r = waveResidual(f, point.x, point.y, point.t, problem);
      const c = 2 * config.lambdaPde * r / nPde, sigma = spongeDamping(point.x, point.y);
      pde += config.lambdaPde * r * r / nPde;
      backwardWave(net, {
        ut: c * scale * 2 * sigma,
        uxx: -c * scale * config.velocity * config.velocity,
        uyy: -c * scale * config.velocity * config.velocity,
        utt: c * scale,
      }, config.duration, g);
    }
    const nInitial = problem.initial.length;
    for (const point of problem.initial) {
      const f = forwardWave(net, point.x, point.y, 0, config.duration);
      const c = 2 * config.lambdaInitial / nInitial;
      initial += config.lambdaInitial * (f.u * f.u + (config.duration * f.ut) ** 2) / nInitial;
      backwardWave(net, { u: c * f.u, ut: c * config.duration * config.duration * f.ut }, config.duration, g);
    }
    const nBoundary = problem.boundary.length;
    for (const point of problem.boundary) {
      const u = forwardWave(net, point.x, point.y, point.t, config.duration).u;
      const c = 2 * config.lambdaBoundary * u / nBoundary;
      boundary += config.lambdaBoundary * u * u / nBoundary;
      backwardWave(net, { u: c }, config.duration, g);
    }
  }
  return { parts: { data, pde, initial, boundary, total: data + pde + initial + boundary }, grad: g };
}

const WAVE_AXIS = Array.from({ length: WAVE_GRID_SIZE }, (_, i) => i / (WAVE_GRID_SIZE - 1));
const rms = (values: number[]) => Math.sqrt(values.reduce((sum, v) => sum + v * v, 0) / Math.max(1, values.length));
const rmse = (a: number[], b: number[]) => Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / Math.max(1, a.length));

export class AcousticWaveSession {
  readonly problem: WaveProblem;
  readonly dataNet: Net;
  readonly pinnNet: Net;
  private optData: Adam;
  private optPinn: Adam;
  private gData: Grad;
  private gPinn: Grad;
  step = 0;
  readonly history: WaveHistoryPoint[] = [];
  private last = { dataOnly: 0, pinn: { data: 0, pde: 0, initial: 0, boundary: 0, total: 0 } };
  private acc = { n: 0, data: 0, pd: 0, pp: 0, pi: 0, pb: 0 };

  constructor(readonly config: AcousticWaveConfig) {
    this.problem = makeWaveProblem(config);
    const sizes = [3, ...Array(config.layers).fill(config.hidden), 1];
    this.dataNet = makeNet(sizes, config.seed ^ 0x2202);
    this.pinnNet = makeNet(sizes, config.seed ^ 0x2202);
    this.optData = new Adam(this.dataNet, config.lr);
    this.optPinn = new Adam(this.pinnNet, config.lr);
    this.gData = zeroGrad(this.dataNet);
    this.gPinn = zeroGrad(this.pinnNet);
    this.record();
  }

  trainStep() {
    const d = lossAndGradWave(this.dataNet, this.problem, "data", this.gData);
    this.optData.step(this.dataNet, d.grad);
    const p = lossAndGradWave(this.pinnNet, this.problem, "pinn", this.gPinn);
    this.optPinn.step(this.pinnNet, p.grad);
    this.step++;
    const a = this.acc;
    a.n++; a.data += d.parts.data; a.pd += p.parts.data; a.pp += p.parts.pde;
    a.pi += p.parts.initial; a.pb += p.parts.boundary;
    if (this.step % WAVE_HISTORY_EVERY === 0) {
      this.last = {
        dataOnly: a.data / a.n,
        pinn: { data: a.pd / a.n, pde: a.pp / a.n, initial: a.pi / a.n, boundary: a.pb / a.n,
          total: (a.pd + a.pp + a.pi + a.pb) / a.n },
      };
      this.acc = { n: 0, data: 0, pd: 0, pp: 0, pi: 0, pb: 0 };
      this.record();
    }
  }

  trainSteps(count: number) {
    for (let i = 0; i < Math.max(0, Math.floor(count)); i++) this.trainStep();
  }

  private record() {
    if (this.step === 0) {
      this.last = {
        dataOnly: evaluateWaveLoss(this.dataNet, this.problem, "data").data,
        pinn: evaluateWaveLoss(this.pinnNet, this.problem, "pinn"),
      };
    }
    const diagnosticIndex = Math.floor((this.problem.frames.length - 1) * 0.7);
    const snap = this.evaluateSlice(diagnosticIndex);
    this.history.push({
      step: this.step, dataOnly: this.last.dataOnly, pinn: this.last.pinn,
      rmseData: snap.rmseData, rmsePinn: snap.rmsePinn,
    });
  }

  private evaluateSlice(timeIndex: number) {
    const { problem } = this, frame = problem.frames[timeIndex];
    const reference: number[] = [], dataOnly: number[] = [], pinn: number[] = [], residual: number[] = [];
    const t = problem.times[timeIndex];
    for (const y of WAVE_AXIS) for (const x of WAVE_AXIS) {
      reference.push(sampleFrame(frame, problem.gridSize, x, y));
      dataOnly.push(forwardWave(this.dataNet, x, y, t, this.config.duration).u * problem.fieldScale);
      const f = forwardWave(this.pinnNet, x, y, t, this.config.duration);
      pinn.push(f.u * problem.fieldScale);
      residual.push(waveResidual(f, x, y, t, problem));
    }
    return { reference, dataOnly, pinn, residual, rmseData: rmse(dataOnly, reference), rmsePinn: rmse(pinn, reference) };
  }

  snapshot(timeIndex = 0): AcousticWaveSnapshot {
    const index = clamp(Math.floor(timeIndex), 0, this.problem.frames.length - 1);
    const slice = this.evaluateSlice(index), time = this.problem.times[index];
    const collocationResiduals = this.problem.collocation.map((p) =>
      waveResidual(forwardWave(this.pinnNet, p.x, p.y, p.t, this.config.duration), p.x, p.y, p.t, this.problem));
    const edgeValues: Record<WaveBoundaryEdge, number[]> = { left: [], right: [], bottom: [], top: [] };
    for (const p of this.problem.boundary) edgeValues[p.edge].push(forwardWave(this.pinnNet, p.x, p.y, p.t, this.config.duration).u);
    const boundaryByEdge = Object.fromEntries((Object.keys(edgeValues) as WaveBoundaryEdge[]).map((edge) => [
      edge, { rms: rms(edgeValues[edge]), maxAbs: Math.max(0, ...edgeValues[edge].map(Math.abs)) },
    ])) as Record<WaveBoundaryEdge, WaveEdgeMetric>;
    const initialDisplacements: number[] = [], initialVelocities: number[] = [];
    for (const p of this.problem.initial) {
      const f = forwardWave(this.pinnNet, p.x, p.y, 0, this.config.duration);
      initialDisplacements.push(f.u); initialVelocities.push(this.config.duration * f.ut);
    }
    const trace = inspectForwardWave(this.pinnNet, 0.5, 0.5, time, this.config.duration);
    const nearTime = Math.max(this.problem.dt * 1.5, 0.012);
    return {
      step: this.step, timeIndex: index, time, duration: this.problem.times[this.problem.times.length - 1],
      dt: this.problem.dt, totalFrames: this.problem.frames.length, axis: WAVE_AXIS,
      ...slice, error: slice.pinn.map((v, i) => v - slice.reference[i]),
      observations: this.problem.observations,
      observationsAtTime: this.problem.observations.filter((p) => Math.abs(p.t - time) <= nearTime).map(({ x, y }) => ({ x, y })),
      collocationAtTime: this.problem.collocation.filter((p) => Math.abs(p.t - time) <= nearTime).map(({ x, y }) => ({ x, y })),
      source: { x: 0.5, y: 0.5 }, fieldScale: this.problem.fieldScale,
      residualRms: rms(slice.residual), centreResidual: waveResidual(trace, 0.5, 0.5, time, this.problem),
      collocationResidualRms: rms(collocationResiduals),
      initialDisplacementRms: rms(initialDisplacements), initialVelocityRms: rms(initialVelocities),
      boundaryRms: rms(Object.values(edgeValues).flat()), boundaryByEdge,
      losses: {
        dataOnly: evaluateWaveLoss(this.dataNet, this.problem, "data"),
        pinn: evaluateWaveLoss(this.pinnNet, this.problem, "pinn"),
      },
      history: this.history.slice(),
      network: { layerSizes: [...this.pinnNet.sizes], parameterCount: paramCount(this.pinnNet), trace },
    };
  }
}
