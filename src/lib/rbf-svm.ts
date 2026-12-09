export type KernelType = "linear" | "rbf";
export type DatasetKind = "linear" | "xor" | "two-moons" | "circles";
export type BinaryLabel = -1 | 1;

export interface SvmSample {
  id: number;
  x: [number, number];
  y: BinaryLabel;
}

export interface DatasetSplit {
  train: SvmSample[];
  test: SvmSample[];
}

export interface SvmOptions {
  kernel: KernelType;
  C: number;
  gamma: number;
  tolerance?: number;
  epsilon?: number;
  maxPasses?: number;
  maxIterations?: number;
}

export interface SvmModel {
  samples: SvmSample[];
  alphas: number[];
  bias: number;
  kernel: KernelType;
  C: number;
  gamma: number;
  supportVectorIndices: number[];
  marginSupportVectorIndices: number[];
  iterations: number;
  passes: number;
  converged: boolean;
}

export interface ClassificationMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  confusionMatrix: [[number, number], [number, number]];
  count: number;
}

export interface ExportMetadata {
  dataset: DatasetKind;
  noise: number;
  seed: number;
  sampleCount: number;
}

export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number) {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Generate balanced, reproducible two-dimensional teaching datasets. */
export function makeDataset(kind: DatasetKind, count = 120, noise = 0.1, seed = 42): SvmSample[] {
  if (!Number.isFinite(noise) || noise < 0 || noise > 0.6) throw new Error("noise must be between 0 and 0.6");
  const size = Math.max(40, Math.min(240, Math.round(count / 4) * 4));
  const rng = mulberry32(seed);
  const samples: SvmSample[] = [];
  const add = (x: number, y: number, label: BinaryLabel) => {
    samples.push({
      id: samples.length,
      x: [x + noise * gaussian(rng), y + noise * gaussian(rng)],
      y: label,
    });
  };

  if (kind === "xor") {
    for (let i = 0; i < size; i++) {
      const quadrant = i % 4;
      const sx = quadrant === 0 || quadrant === 2 ? -1 : 1;
      const sy = quadrant === 0 || quadrant === 1 ? -1 : 1;
      add(sx * (0.3 + 0.6 * rng()), sy * (0.3 + 0.6 * rng()), (sx * sy > 0 ? 1 : -1));
    }
  } else {
    for (const label of [-1, 1] as const) {
      for (let i = 0; i < size / 2; i++) {
        const angle = 2 * Math.PI * rng();
        if (kind === "linear") {
          add((label < 0 ? -0.55 : 0.55) + 0.2 * gaussian(rng), 0.55 * gaussian(rng), label);
        } else if (kind === "two-moons") {
          if (label < 0) add(0.65 * Math.cos(angle) - 0.325, 0.65 * Math.sin(angle), label);
          else add(0.325 - 0.65 * Math.cos(angle), 0.325 - 0.65 * Math.sin(angle), label);
        } else {
          const radius = label < 0 ? 0.42 : 0.82;
          add(radius * Math.cos(angle), radius * Math.sin(angle), label);
        }
      }
    }
  }
  return shuffle(samples, rng).map((sample, id) => ({ ...sample, id }));
}

/** A stratified split: each class contributes the same fraction to train and test. */
export function splitDataset(samples: SvmSample[], seed = 42, trainRatio = 0.75): DatasetSplit {
  if (trainRatio <= 0.5 || trainRatio >= 0.95) throw new Error("trainRatio must be between 0.5 and 0.95");
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const negative = shuffle(samples.filter((sample) => sample.y === -1), rng);
  const positive = shuffle(samples.filter((sample) => sample.y === 1), rng);
  if (!negative.length || !positive.length) throw new Error("Both classes are required");
  const negativeCut = Math.floor(negative.length * trainRatio);
  const positiveCut = Math.floor(positive.length * trainRatio);
  return {
    train: shuffle([...negative.slice(0, negativeCut), ...positive.slice(0, positiveCut)], rng),
    test: shuffle([...negative.slice(negativeCut), ...positive.slice(positiveCut)], rng),
  };
}

export function kernelValue(a: readonly number[], b: readonly number[], kernel: KernelType, gamma = 2): number {
  if (a.length !== b.length) throw new Error("Kernel inputs must have the same dimension");
  if (kernel === "linear") return a.reduce((sum, value, index) => sum + value * b[index], 0);
  const squaredDistance = a.reduce((sum, value, index) => sum + (value - b[index]) ** 2, 0);
  return Math.exp(-gamma * squaredDistance);
}

export function kernelMatrix(samples: SvmSample[], kernel: KernelType, gamma = 2): number[][] {
  return samples.map((left) => samples.map((right) => kernelValue(left.x, right.x, kernel, gamma)));
}

const clamp = (value: number, lower: number, upper: number) => Math.max(lower, Math.min(upper, value));

/**
 * Binary C-SVC trained with a deterministic Platt-style Sequential Minimal
 * Optimization loop. The equality constraint is preserved by every pair update.
 */
export function trainSvm(samples: SvmSample[], options: SvmOptions): SvmModel {
  const { kernel, C, gamma } = options;
  const tolerance = options.tolerance ?? 1e-3;
  const epsilon = options.epsilon ?? 1e-5;
  const maxPasses = options.maxPasses ?? 10;
  const maxIterations = options.maxIterations ?? 16000;

  if (samples.length < 2) throw new Error("At least two training samples are required");
  if (!samples.some((sample) => sample.y === -1) || !samples.some((sample) => sample.y === 1)) {
    throw new Error("Training data must contain both classes");
  }
  if (!Number.isFinite(C) || C <= 0) throw new Error("C must be positive and finite");
  if (!Number.isFinite(gamma) || gamma <= 0) throw new Error("gamma must be positive and finite");
  if (samples.some((sample) => sample.x.some((value) => !Number.isFinite(value)))) {
    throw new Error("Training coordinates must be finite");
  }

  const data = samples.map((sample) => ({ ...sample, x: [...sample.x] as [number, number] }));
  const labels = data.map((sample) => sample.y);
  const gram = kernelMatrix(data, kernel, gamma);
  const alphas = Array<number>(data.length).fill(0);
  let bias = 0;
  let passes = 0;
  let iterations = 0;

  const decisionAtIndex = (index: number) => {
    let value = bias;
    for (let k = 0; k < data.length; k++) value += alphas[k] * labels[k] * gram[k][index];
    return value;
  };

  while (passes < maxPasses && iterations < maxIterations) {
    let changed = 0;
    for (let i = 0; i < data.length && iterations < maxIterations; i++) {
      const errorI = decisionAtIndex(i) - labels[i];
      const violatesKkt =
        (labels[i] * errorI < -tolerance && alphas[i] < C - epsilon) ||
        (labels[i] * errorI > tolerance && alphas[i] > epsilon);
      if (!violatesKkt) {
        iterations++;
        continue;
      }

      const errors = data.map((_, index) => decisionAtIndex(index) - labels[index]);
      const candidates = data
        .map((_, index) => index)
        .filter((index) => index !== i)
        .sort((left, right) => Math.abs(errorI - errors[right]) - Math.abs(errorI - errors[left]));

      for (const j of candidates) {
        const errorJ = errors[j];
        const oldI = alphas[i];
        const oldJ = alphas[j];
        let lower: number;
        let upper: number;

        if (labels[i] !== labels[j]) {
          lower = Math.max(0, oldJ - oldI);
          upper = Math.min(C, C + oldJ - oldI);
        } else {
          lower = Math.max(0, oldI + oldJ - C);
          upper = Math.min(C, oldI + oldJ);
        }
        if (upper - lower < epsilon) continue;

        const eta = 2 * gram[i][j] - gram[i][i] - gram[j][j];
        if (eta >= -1e-12) continue;

        const nextJ = clamp(oldJ - labels[j] * (errorI - errorJ) / eta, lower, upper);
        if (Math.abs(nextJ - oldJ) < epsilon * (nextJ + oldJ + epsilon)) continue;

        const nextI = oldI + labels[i] * labels[j] * (oldJ - nextJ);
        const deltaI = nextI - oldI;
        const deltaJ = nextJ - oldJ;
        const bias1 = bias - errorI - labels[i] * deltaI * gram[i][i] - labels[j] * deltaJ * gram[i][j];
        const bias2 = bias - errorJ - labels[i] * deltaI * gram[i][j] - labels[j] * deltaJ * gram[j][j];

        if (nextI > epsilon && nextI < C - epsilon) bias = bias1;
        else if (nextJ > epsilon && nextJ < C - epsilon) bias = bias2;
        else bias = (bias1 + bias2) / 2;

        alphas[i] = nextI;
        alphas[j] = nextJ;
        changed++;
        break;
      }
      iterations++;
    }
    passes = changed === 0 ? passes + 1 : 0;
  }

  const supportVectorIndices = alphas.map((alpha, index) => alpha > epsilon ? index : -1).filter((index) => index >= 0);
  const marginSupportVectorIndices = alphas.map((alpha, index) => alpha > epsilon && alpha < C - epsilon ? index : -1).filter((index) => index >= 0);
  return {
    samples: data,
    alphas,
    bias,
    kernel,
    C,
    gamma,
    supportVectorIndices,
    marginSupportVectorIndices,
    iterations,
    passes,
    converged: passes >= maxPasses,
  };
}

export function decisionFunction(model: SvmModel, input: readonly number[]): number {
  let value = model.bias;
  for (const index of model.supportVectorIndices) {
    const sample = model.samples[index];
    value += model.alphas[index] * sample.y * kernelValue(sample.x, input, model.kernel, model.gamma);
  }
  return value;
}

export function predictSvm(model: SvmModel, input: readonly number[]): BinaryLabel {
  return decisionFunction(model, input) >= 0 ? 1 : -1;
}

export function evaluateSvm(model: SvmModel, samples: SvmSample[]): ClassificationMetrics {
  let tn = 0, fp = 0, fn = 0, tp = 0;
  for (const sample of samples) {
    const prediction = predictSvm(model, sample.x);
    if (sample.y === -1 && prediction === -1) tn++;
    else if (sample.y === -1 && prediction === 1) fp++;
    else if (sample.y === 1 && prediction === -1) fn++;
    else tp++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  return {
    accuracy: samples.length ? (tp + tn) / samples.length : 0,
    precision,
    recall,
    f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0,
    confusionMatrix: [[tn, fp], [fn, tp]],
    count: samples.length,
  };
}

export function serializeExperiment(
  model: SvmModel,
  testSamples: SvmSample[],
  metadata: ExportMetadata,
): string {
  const metrics = evaluateSvm(model, testSamples);
  return JSON.stringify({
    schemaVersion: 1,
    metadata,
    model: {
      kernel: model.kernel,
      C: model.C,
      gamma: model.gamma,
      bias: model.bias,
      alphas: model.alphas,
      supportVectorIndices: model.supportVectorIndices,
      marginSupportVectorIndices: model.marginSupportVectorIndices,
      iterations: model.iterations,
      passes: model.passes,
      converged: model.converged,
    },
    trainingSamples: model.samples,
    testSamples,
    testMetrics: metrics,
  }, null, 2);
}
