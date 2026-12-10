/**
 * 2D constant-density acoustic modelling and adjoint-state velocity inversion.
 *
 * Forward equation:
 *   p_tt + 2 sigma(x,z) p_t - c(x,z)^2 Laplacian(p) = s(x,z,t)
 *
 * A second-order explicit finite-difference scheme is used on a regular grid.
 * The absorbing boundary is a quadratic sponge, not a PML. Density is fixed,
 * and the experiment is synthetic; it is not an elastic or field-data solver.
 */
export type VelocityPreset = "layered-lens" | "dipping-block";
export interface SeismicPoint { x: number; z: number }
export interface SeismicConfig {
  gridSize: number;
  duration: number;
  frequency: number;
  sourceCount: number;
  receiverCount: number;
  velocityMin: number;
  velocityMax: number;
  cfl: number;
  spongeThickness: number;
  spongeMax: number;
  sourceAmplitude: number;
  maxIterations: number;
  stepFraction: number;
}
export const DEFAULT_SEISMIC_CONFIG: SeismicConfig = {
  gridSize: 45, duration: 0.62, frequency: 6.5, sourceCount: 3, receiverCount: 29,
  velocityMin: 1.3, velocityMax: 2.5, cfl: 0.42, spongeThickness: 0.1,
  spongeMax: 18, sourceAmplitude: 50, maxIterations: 12, stepFraction: 0.12,
};
export interface ShotRecord {
  source: SeismicPoint;
  samples: Float64Array;
}
export interface SeismicHistoryPoint {
  iteration: number;
  misfit: number;
  relativeMisfit: number;
  acceptedStep: number;
}
export interface SeismicSnapshot {
  preset: VelocityPreset;
  iteration: number;
  maxIterations: number;
  misfit: number;
  initialMisfit: number;
  relativeMisfit: number;
  reductionPercent: number;
  gradientRms: number;
  acceptedStep: number;
  gridSize: number;
  dt: number;
  times: number[];
  sourceCount: number;
  receiverCount: number;
  selectedShot: number;
  sources: SeismicPoint[];
  receivers: SeismicPoint[];
  trueVelocity: number[];
  initialVelocity: number[];
  currentVelocity: number[];
  targetGather: number[];
  predictedGather: number[];
  residualGather: number[];
  gatherScale: number;
  residualRms: number;
  history: SeismicHistoryPoint[];
}

export interface ForwardShotResult {
  samples: Float64Array;
  states?: Float64Array[];
  dt: number;
  steps: number;
}
export interface ShotGradientResult {
  misfit: number;
  gradientQ: Float64Array;
}
export interface InversionStepResult {
  velocity: Float64Array;
  predicted: ShotRecord[];
  misfit: number;
  previousMisfit: number;
  gradientRms: number;
  acceptedStep: number;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const indexOf = (x: number, z: number, n: number) =>
  Math.round(z * (n - 1)) * n + Math.round(x * (n - 1));
const ricker = (t: number, frequency: number) => {
  const a = Math.PI * frequency * (t - 1.5 / frequency);
  return (1 - 2 * a * a) * Math.exp(-a * a);
};
const gaussian = (x: number, z: number, sx: number, sz: number) =>
  Math.exp(-0.5 * ((x / sx) ** 2 + (z / sz) ** 2));
const rms = (values: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i] * values[i];
  return Math.sqrt(sum / Math.max(1, values.length));
};
const timeGrid = (config: SeismicConfig) => {
  const dx = 1 / (config.gridSize - 1);
  const dt = config.cfl * dx / (config.velocityMax * Math.SQRT2);
  const steps = Math.max(2, Math.floor(config.duration / dt));
  const times = Array.from({ length: steps + 1 }, (_, i) => i * dt);
  return { dx, dt, steps, times };
};
const makeDamping = (config: SeismicConfig) => {
  const n = config.gridSize, result = new Float64Array(n * n);
  const thickness = Math.max(1, config.spongeThickness * (n - 1));
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
    const edge = Math.min(ix, iz, n - 1 - ix, n - 1 - iz);
    const depth = Math.max(0, (thickness - edge) / thickness);
    result[iz * n + ix] = config.spongeMax * depth * depth;
  }
  return result;
};
const laplacianAt = (field: Float64Array, i: number, n: number, invDx2: number) =>
  (field[i - 1] + field[i + 1] + field[i - n] + field[i + n] - 4 * field[i]) * invDx2;

export function makeVelocityModel(preset: VelocityPreset, gridSize = DEFAULT_SEISMIC_CONFIG.gridSize) {
  const n = gridSize, model = new Float64Array(n * n);
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
    const x = ix / (n - 1), z = iz / (n - 1);
    let velocity: number;
    if (preset === "layered-lens") {
      const background = z < 0.44 ? 1.55 : 2.18;
      velocity = background - 0.48 * gaussian(x - 0.53, z - 0.68, 0.13, 0.09);
    } else {
      const interfaceDepth = 0.37 + 0.18 * x;
      const background = z < interfaceDepth ? 1.52 : 2.16;
      const block = x > 0.64 && x < 0.83 && z > 0.57 && z < 0.79 ? 0.28 : 0;
      velocity = background + block;
    }
    model[iz * n + ix] = velocity;
  }
  return model;
}

export function makeInitialVelocityModel(gridSize = DEFAULT_SEISMIC_CONFIG.gridSize) {
  const n = gridSize, model = new Float64Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    const z = iz / (n - 1), velocity = 1.52 + 0.56 * z;
    for (let ix = 0; ix < n; ix++) model[iz * n + ix] = velocity;
  }
  return model;
}

export function makeAcquisition(config: SeismicConfig) {
  const n = config.gridSize;
  const sourceZ = Math.round(0.14 * (n - 1)) / (n - 1);
  const receiverStart = Math.round(0.06 * (n - 1));
  const receiverEnd = Math.round(0.94 * (n - 1));
  const receivers = Array.from({ length: config.receiverCount }, (_, i) => {
    const ix = Math.round(receiverStart + i * (receiverEnd - receiverStart) / (config.receiverCount - 1));
    return { x: ix / (n - 1), z: sourceZ };
  });
  const sources = Array.from({ length: config.sourceCount }, (_, i) => {
    const x = config.sourceCount === 1 ? 0.5 : 0.18 + i * 0.64 / (config.sourceCount - 1);
    const ix = Math.round(x * (n - 1));
    return { x: ix / (n - 1), z: sourceZ };
  });
  return { sources, receivers };
}

export function simulateShot(
  velocity: Float64Array,
  source: SeismicPoint,
  receivers: SeismicPoint[],
  config: SeismicConfig,
  retainStates = false,
): ForwardShotResult {
  const n = config.gridSize, count = n * n;
  if (velocity.length !== count) throw new Error("Velocity model dimensions do not match gridSize.");
  const { dx, dt, steps } = timeGrid(config), invDx2 = 1 / (dx * dx);
  const damping = makeDamping(config), q = new Float64Array(count), sourceField = new Float64Array(count);
  const sourceIndex = indexOf(source.x, source.z, n), sx = sourceIndex % n, sz = Math.floor(sourceIndex / n);
  const sourceSigma = 0.026;
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
    const i = iz * n + ix, x = ix / (n - 1), z = iz / (n - 1);
    q[i] = velocity[i] * velocity[i];
    sourceField[i] = gaussian(x - sx / (n - 1), z - sz / (n - 1), sourceSigma, sourceSigma);
  }
  const receiverIndices = receivers.map((point) => indexOf(point.x, point.z, n));
  let previous = new Float64Array(count), current = new Float64Array(count);
  const samples = new Float64Array((steps + 1) * receivers.length);
  const states = retainStates ? [current.slice()] : undefined;
  for (let step = 0; step < steps; step++) {
    const t = step * dt, wavelet = ricker(t, config.frequency), next = new Float64Array(count);
    for (let iz = 1; iz < n - 1; iz++) for (let ix = 1; ix < n - 1; ix++) {
      const i = iz * n + ix, sigma = damping[i], lap = laplacianAt(current, i, n, invDx2);
      next[i] = (2 * current[i] - (1 - sigma * dt) * previous[i]
        + dt * dt * (q[i] * lap + config.sourceAmplitude * sourceField[i] * wavelet))
        / (1 + sigma * dt);
    }
    previous = current;
    current = next;
    for (let r = 0; r < receiverIndices.length; r++) samples[(step + 1) * receivers.length + r] = current[receiverIndices[r]];
    if (states) states.push(current.slice());
  }
  return { samples, states, dt, steps };
}

export function simulateSurvey(
  velocity: Float64Array,
  sources: SeismicPoint[],
  receivers: SeismicPoint[],
  config: SeismicConfig,
) {
  return sources.map((source) => ({
    source,
    samples: simulateShot(velocity, source, receivers, config).samples,
  }));
}

export function surveyMisfit(predicted: ShotRecord[], observed: ShotRecord[], dataScale: number) {
  if (predicted.length !== observed.length || predicted.length === 0) {
    throw new Error("Predicted and observed surveys must contain the same non-zero shot count.");
  }
  const sampleCount = predicted.reduce((sum, shot) => sum + shot.samples.length, 0);
  const scale2 = Math.max(1e-20, dataScale * dataScale);
  let sum = 0;
  for (let s = 0; s < predicted.length; s++) {
    if (predicted[s].samples.length !== observed[s].samples.length) throw new Error("Shot gather dimensions do not match.");
    for (let i = 0; i < predicted[s].samples.length; i++) {
      const residual = predicted[s].samples[i] - observed[s].samples[i];
      sum += residual * residual / scale2;
    }
  }
  return 0.5 * sum / Math.max(1, sampleCount);
}

/** Discrete adjoint gradient of normalized least-squares data misfit w.r.t. q=c². */
export function computeShotGradient(
  velocity: Float64Array,
  source: SeismicPoint,
  receivers: SeismicPoint[],
  observed: Float64Array,
  config: SeismicConfig,
  dataScale: number,
  totalSampleCount = observed.length,
): ShotGradientResult {
  const forward = simulateShot(velocity, source, receivers, config, true);
  const states = forward.states!;
  const n = config.gridSize, count = n * n, invDx2 = (n - 1) ** 2;
  const dt = forward.dt, scale2 = Math.max(1e-20, dataScale * dataScale);
  const q = Float64Array.from(velocity, (v) => v * v), damping = makeDamping(config);
  const receiverIndices = receivers.map((point) => indexOf(point.x, point.z, n));
  const gradientQ = new Float64Array(count);
  let lambdaNext = new Float64Array(count), lambdaCurrent = new Float64Array(count);
  let misfitSum = 0;
  for (let j = 0; j < forward.steps + 1; j++) {
    for (let r = 0; r < receivers.length; r++) {
      const e = forward.samples[j * receivers.length + r] - observed[j * receivers.length + r];
      misfitSum += e * e / scale2;
    }
  }
  const misfit = 0.5 * misfitSum / Math.max(1, totalSampleCount);
  for (let j = forward.steps; j >= 1; j--) {
    const lambdaPrevious = new Float64Array(count);
    for (let iz = 1; iz < n - 1; iz++) for (let ix = 1; ix < n - 1; ix++) {
      const i = iz * n + ix, sigma = damping[i];
      const qLambdaCentre = q[i] * lambdaCurrent[i];
      const qLambdaLeft = q[i - 1] * lambdaCurrent[i - 1];
      const qLambdaRight = q[i + 1] * lambdaCurrent[i + 1];
      const qLambdaUp = q[i - n] * lambdaCurrent[i - n];
      const qLambdaDown = q[i + n] * lambdaCurrent[i + n];
      const lapQlambda = (qLambdaLeft + qLambdaRight + qLambdaUp + qLambdaDown - 4 * qLambdaCentre) * invDx2;
      lambdaPrevious[i] = (2 * lambdaCurrent[i] - (1 - sigma * dt) * lambdaNext[i]
        + dt * dt * lapQlambda) / (1 + sigma * dt);
    }
    const normalization = Math.max(1, totalSampleCount) * scale2;
    for (let r = 0; r < receivers.length; r++) {
      const i = receiverIndices[r];
      const e = forward.samples[j * receivers.length + r] - observed[j * receivers.length + r];
      lambdaPrevious[i] -= e / (normalization * (1 + damping[i] * dt));
    }
    const state = states[j - 1];
    for (let iz = 1; iz < n - 1; iz++) for (let ix = 1; ix < n - 1; ix++) {
      const i = iz * n + ix;
      gradientQ[i] -= dt * dt * lambdaPrevious[i] * laplacianAt(state, i, n, invDx2);
    }
    lambdaNext = lambdaCurrent;
    lambdaCurrent = lambdaPrevious;
  }
  return { misfit, gradientQ };
}

export function computeSurveyGradient(
  velocity: Float64Array,
  sources: SeismicPoint[],
  receivers: SeismicPoint[],
  observed: ShotRecord[],
  config: SeismicConfig,
  dataScale: number,
) {
  if (sources.length !== observed.length) throw new Error("One observed gather is required per source.");
  const gradientQ = new Float64Array(velocity.length);
  const totalSamples = observed.reduce((sum, shot) => sum + shot.samples.length, 0);
  let misfit = 0;
  for (let s = 0; s < sources.length; s++) {
    const result = computeShotGradient(velocity, sources[s], receivers, observed[s].samples,
      config, dataScale, totalSamples);
    misfit += result.misfit;
    for (let i = 0; i < gradientQ.length; i++) gradientQ[i] += result.gradientQ[i];
  }
  return { misfit, gradientQ };
}

function smoothGradient(values: Float64Array, n: number) {
  const result = new Float64Array(values.length);
  for (let iz = 1; iz < n - 1; iz++) for (let ix = 1; ix < n - 1; ix++) {
    const i = iz * n + ix;
    result[i] = 0.5 * values[i] + 0.125 * (values[i - 1] + values[i + 1] + values[i - n] + values[i + n]);
  }
  return result;
}

export function inversionStep(
  velocity: Float64Array,
  sources: SeismicPoint[],
  receivers: SeismicPoint[],
  observed: ShotRecord[],
  config: SeismicConfig,
  dataScale: number,
  currentPredicted?: ShotRecord[],
): InversionStepResult {
  const predicted = currentPredicted ?? simulateSurvey(velocity, sources, receivers, config);
  const previousMisfit = surveyMisfit(predicted, observed, dataScale);
  const { gradientQ } = computeSurveyGradient(velocity, sources, receivers, observed, config, dataScale);
  const gradient = smoothGradient(gradientQ, config.gridSize);
  let maxAbs = 0, sumSquares = 0, count = 0;
  for (let i = 0; i < gradient.length; i++) {
    maxAbs = Math.max(maxAbs, Math.abs(gradient[i]));
    sumSquares += gradient[i] * gradient[i];
    count++;
  }
  const gradientRms = Math.sqrt(sumSquares / Math.max(1, count));
  if (!(maxAbs > 1e-24)) {
    return { velocity, predicted, misfit: previousMisfit, previousMisfit, gradientRms, acceptedStep: 0 };
  }
  const n = config.gridSize, minQ = config.velocityMin ** 2, maxQ = config.velocityMax ** 2;
  const qRange = maxQ - minQ;
  const damping = makeDamping(config);
  for (let attempt = 0; attempt < 6; attempt++) {
    const alpha = config.stepFraction * Math.pow(0.5, attempt);
    const candidate = new Float64Array(velocity.length);
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
      const i = iz * n + ix, q = velocity[i] * velocity[i];
      const active = ix > 2 && iz > 2 && ix < n - 3 && iz < n - 3 && damping[i] < config.spongeMax * 0.08;
      const nextQ = active ? clamp(q - alpha * qRange * gradient[i] / maxAbs, minQ, maxQ) : q;
      candidate[i] = Math.sqrt(nextQ);
    }
    const candidatePredicted = simulateSurvey(candidate, sources, receivers, config);
    const candidateMisfit = surveyMisfit(candidatePredicted, observed, dataScale);
    if (candidateMisfit < previousMisfit) {
      return { velocity: candidate, predicted: candidatePredicted, misfit: candidateMisfit,
        previousMisfit, gradientRms, acceptedStep: alpha };
    }
  }
  return { velocity, predicted, misfit: previousMisfit, previousMisfit, gradientRms, acceptedStep: 0 };
}

export class SeismicInversionSession {
  readonly config: SeismicConfig;
  readonly trueVelocity: Float64Array;
  readonly initialVelocity: Float64Array;
  readonly sources: SeismicPoint[];
  readonly receivers: SeismicPoint[];
  readonly target: ShotRecord[];
  readonly times: number[];
  readonly dt: number;
  readonly dataScale: number;
  velocity: Float64Array;
  predicted: ShotRecord[];
  iteration = 0;
  gradientRms = 0;
  acceptedStep = 0;
  readonly history: SeismicHistoryPoint[] = [];
  readonly initialMisfit: number;
  misfit: number;

  constructor(readonly preset: VelocityPreset, config: SeismicConfig = DEFAULT_SEISMIC_CONFIG) {
    this.config = { ...config };
    const grid = timeGrid(config), acquisition = makeAcquisition(config);
    this.dt = grid.dt;
    this.times = grid.times;
    this.sources = acquisition.sources;
    this.receivers = acquisition.receivers;
    this.trueVelocity = makeVelocityModel(preset, config.gridSize);
    this.initialVelocity = makeInitialVelocityModel(config.gridSize);
    this.target = simulateSurvey(this.trueVelocity, this.sources, this.receivers, config);
    this.dataScale = Math.max(1e-12, rms(this.target.flatMap((shot) => Array.from(shot.samples))));
    this.velocity = this.initialVelocity.slice();
    this.predicted = simulateSurvey(this.velocity, this.sources, this.receivers, config);
    this.misfit = surveyMisfit(this.predicted, this.target, this.dataScale);
    this.initialMisfit = this.misfit;
    this.history.push({ iteration: 0, misfit: this.misfit, relativeMisfit: 1, acceptedStep: 0 });
  }

  step() {
    if (this.iteration >= this.config.maxIterations) return;
    const result = inversionStep(this.velocity, this.sources, this.receivers, this.target,
      this.config, this.dataScale, this.predicted);
    this.velocity = result.velocity;
    this.predicted = result.predicted;
    this.misfit = result.misfit;
    this.gradientRms = result.gradientRms;
    this.acceptedStep = result.acceptedStep;
    this.iteration++;
    this.history.push({
      iteration: this.iteration, misfit: this.misfit,
      relativeMisfit: this.misfit / Math.max(1e-20, this.initialMisfit),
      acceptedStep: this.acceptedStep,
    });
  }

  runSteps(count: number) {
    for (let i = 0; i < Math.max(0, Math.floor(count)); i++) this.step();
  }

  snapshot(shotIndex = 0): SeismicSnapshot {
    const shot = clamp(Math.floor(shotIndex), 0, this.sources.length - 1);
    const targetGather = Array.from(this.target[shot].samples);
    const predictedGather = Array.from(this.predicted[shot].samples);
    const residualGather = predictedGather.map((value, i) => value - targetGather[i]);
    return {
      preset: this.preset, iteration: this.iteration, maxIterations: this.config.maxIterations,
      misfit: this.misfit, initialMisfit: this.initialMisfit,
      relativeMisfit: this.misfit / Math.max(1e-20, this.initialMisfit),
      reductionPercent: (1 - this.misfit / Math.max(1e-20, this.initialMisfit)) * 100,
      gradientRms: this.gradientRms, acceptedStep: this.acceptedStep,
      gridSize: this.config.gridSize, dt: this.dt, times: this.times,
      sourceCount: this.sources.length, receiverCount: this.receivers.length, selectedShot: shot,
      sources: this.sources, receivers: this.receivers,
      trueVelocity: Array.from(this.trueVelocity), initialVelocity: Array.from(this.initialVelocity),
      currentVelocity: Array.from(this.velocity),
      targetGather, predictedGather, residualGather,
      gatherScale: Math.max(1e-12, rms(targetGather)),
      residualRms: rms(residualGather), history: this.history.slice(),
    };
  }
}
