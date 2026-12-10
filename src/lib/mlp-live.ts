import {
  HIDDEN,
  makeDataset,
  makeNetwork,
  makePhases,
  sampleOrder,
  sgdStep,
  type Activation,
  type Network,
  type Phase,
  type Sample,
  type StepTrace,
} from "@/lib/mlp";

export interface MlpLiveConfig {
  seed: number;
  rate: number;
  width: number;
  layers: number;
  activation: Activation;
}

export interface MlpLiveState extends MlpLiveConfig {
  data: Sample[];
  net: Network;
  phases: Phase[];
  epoch: number;
  cursor: number;
  order: number[];
  updates: number;
  trace: StepTrace;
  phase: number;
}

export type MlpLiveAction =
  | { type: "reset"; config: MlpLiveConfig }
  | { type: "rate"; rate: number }
  | { type: "phase"; phase: number }
  | { type: "previous" }
  | { type: "next" };

export const defaultMlpLiveConfig: MlpLiveConfig = {
  seed: 42,
  rate: 0.1,
  width: HIDDEN,
  layers: 1,
  activation: "tanh",
};

function prepare(state: Omit<MlpLiveState, "trace" | "phase">): MlpLiveState {
  const sample = state.data[state.order[state.cursor]];
  return { ...state, trace: sgdStep(state.net, sample, state.rate), phase: 0 };
}

/** Start a deterministic experiment using the same numerical core as the MLP lab. */
export function createMlpLiveState(config: Partial<MlpLiveConfig> = {}): MlpLiveState {
  const resolved = { ...defaultMlpLiveConfig, ...config };
  const data = makeDataset(resolved.seed);
  const net = makeNetwork(
    resolved.seed,
    Array(resolved.layers).fill(resolved.width),
    resolved.activation,
  );
  return prepare({
    ...resolved,
    data,
    net,
    phases: makePhases(resolved.layers),
    epoch: 0,
    cursor: 0,
    order: sampleOrder(data.length, resolved.seed, 0),
    updates: 0,
  });
}

/**
 * Advance one explanatory phase. Only the final phase commits the computed SGD
 * update and loads the next sample; the underlying forward/backward math is
 * always delegated to src/lib/mlp.ts.
 */
export function reduceMlpLiveState(state: MlpLiveState, action: MlpLiveAction): MlpLiveState {
  switch (action.type) {
    case "reset":
      return createMlpLiveState(action.config);
    case "rate":
      return {
        ...state,
        rate: action.rate,
        trace: sgdStep(state.net, state.trace.sample, action.rate),
      };
    case "phase":
      return {
        ...state,
        phase: Math.max(0, Math.min(state.phases.length - 1, Math.floor(action.phase))),
      };
    case "previous":
      return { ...state, phase: Math.max(0, state.phase - 1) };
    case "next": {
      if (state.phase < state.phases.length - 1) {
        return { ...state, phase: state.phase + 1 };
      }
      const net = state.trace.after;
      let { epoch, cursor, order } = state;
      cursor += 1;
      if (cursor >= order.length) {
        epoch += 1;
        cursor = 0;
        order = sampleOrder(state.data.length, state.seed, epoch);
      }
      return prepare({
        ...state,
        net,
        epoch,
        cursor,
        order,
        updates: state.updates + 1,
      });
    }
  }
}
