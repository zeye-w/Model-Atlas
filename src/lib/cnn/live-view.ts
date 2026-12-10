import { relu } from "./ops";
import { forward, type Model, type Sample } from "./training";
import type { BatchTrace } from "./session";

export type CnnLayerId = "first" | "second";

export function inspectCnnSample(model: Model, sample: Sample) {
  const trace = forward(model, sample.signal);
  return {
    ...trace,
    firstActivated: relu(trace.first),
    secondActivated: relu(trace.second),
  };
}

/** Return the real batch-gradient update for one convolution kernel channel. */
export function inspectCnnKernel(
  trace: BatchTrace,
  layer: CnnLayerId,
  filter: number,
  channel: number,
) {
  const weights = trace.before[layer].weights;
  const filterIndex = Math.max(0, Math.min(weights.length - 1, filter));
  const channelIndex = Math.max(0, Math.min(weights[filterIndex].length - 1, channel));
  const before = trace.before[layer].weights[filterIndex][channelIndex];
  const gradient = trace.gradients[layer].weights[filterIndex][channelIndex];
  const after = trace.after[layer].weights[filterIndex][channelIndex];
  return {
    before: [...before],
    gradient: [...gradient],
    after: [...after],
    delta: after.map((value, index) => value - before[index]),
  };
}
