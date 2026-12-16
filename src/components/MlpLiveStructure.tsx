"use client";

import { LocalizedContent } from "@/lib/localized-content";

import { useEffect, useReducer, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { activations, type Activation } from "@/lib/mlp";
import {
  createMlpLiveState,
  reduceMlpLiveState,
  type MlpLiveConfig,
} from "@/lib/mlp-live";
import { NetworkDiagram, fmt } from "@/components/MlpLab/NetworkDiagram";

const activationOptions: { value: Activation; label: string }[] = [
  { value: "tanh", label: "Tanh" },
  { value: "sigmoid", label: "Sigmoid" },
  { value: "relu", label: "ReLU" },
];
const layerOptions = [1, 2, 3];
const widthOptions = [2, 4, 6, 8];

function metric(value: number, digits = 4) {
  if (value === 0) return "0";
  if (Math.abs(value) < 0.001) return value.toExponential(2).replace("-", "−");
  return value.toFixed(digits);
}

export function MlpLiveStructure() {
  const [state, dispatch] = useReducer(reduceMlpLiveState, undefined, () => createMlpLiveState());
  const [playing, setPlaying] = useState(false);
  const current = state.phases[state.phase];
  const isLastPhase = state.phase === state.phases.length - 1;
  const config: MlpLiveConfig = {
    seed: state.seed,
    rate: state.rate,
    width: state.width,
    layers: state.layers,
    activation: state.activation,
  };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => dispatch({ type: "next" }), 1450);
    return () => window.clearTimeout(timer);
  }, [playing, state]);

  const reset = (patch: Partial<MlpLiveConfig> = {}) => {
    setPlaying(false);
    dispatch({ type: "reset", config: { ...config, ...patch } });
  };
  const changePhase = (phase: number) => {
    setPlaying(false);
    dispatch({ type: "phase", phase });
  };

  const trace = state.trace;
  const layerStats = trace.gradNorms.map((gradientNorm, layer) => {
    const deltas = trace.before.W[layer].flatMap((row, j) =>
      row.map((weight, i) => Math.abs(trace.after.W[layer][j][i] - weight)),
    );
    return {
      label: layer === state.layers ? "Output layer" : "Hidden layer " + (layer + 1),
      gradientNorm,
      meanDelta: deltas.reduce((sum, value) => sum + value, 0) / deltas.length,
      maxDelta: Math.max(...deltas),
    };
  });

  return <LocalizedContent><div className="mls-shell">
    <header className="mls-intro">
      <div>
        <span className="mls-eyebrow">LIVE COMPUTATION · MLP</span>
        <h3>One real training step</h3>
        <p>Activations, error signals, gradients and parameter updates are calculated from the current network and sample. This uses the same numerical functions as the full MLP laboratory.</p>
      </div>
      <span className="mls-live-tag"><i/> Live values</span>
    </header>

    <section className="mls-stage" aria-label="Live multilayer perceptron structure">
      <div className="mls-stage-top">
        <div>
          <span className={"mls-direction dir-" + current.direction}>{current.direction === "forward" ? "Forward pass" : current.direction === "backward" ? "Backward pass" : "Parameter update"}</span>
          <h4>{current.title}</h4>
        </div>
        <span className="mls-phase-count">PHASE {String(state.phase + 1).padStart(2, "0")} / {String(state.phases.length).padStart(2, "0")}</span>
      </div>

      <div className="mls-phase-track" aria-label="Training step phases">
        {state.phases.map((phase, index) => <button key={phase.kind + "-" + (phase.layer ?? "none")}
          type="button" className={index === state.phase ? "is-current" : index < state.phase ? "is-complete" : ""}
          aria-current={index === state.phase ? "step" : undefined}
          onClick={() => changePhase(index)} title={phase.title}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <small>{phase.title.replace(/ · layer \d+/, "").replace("Weighted sum", "Σ").replace("Activation", "Act.")}</small>
        </button>)}
      </div>

      <div className={"mls-diagram dir-" + current.direction}>
        <NetworkDiagram trace={trace} phases={state.phases} phase={state.phase}/>
      </div>

      <div className="mls-legend">
        <span><i className="mls-positive"/> Positive weight</span>
        <span><i className="mls-negative"/> Negative weight</span>
        <span><i className="mls-gradient"/> Gradient flow</span>
        <span>Line thickness = |weight|</span>
        <span>Hover an edge for w, ∂L/∂w and Δw</span>
      </div>

      <div className="mls-transport">
        <button type="button" className="btn" disabled={state.phase === 0}
          onClick={() => { setPlaying(false); dispatch({ type: "previous" }); }}>
          <ChevronLeft size={15}/> Back
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setPlaying((value) => !value)}>
          {playing ? <><Pause size={15}/> Pause</> : <><Play size={15}/> Play</>}
        </button>
        <button type="button" className="btn" onClick={() => { setPlaying(false); dispatch({ type: "next" }); }}>
          {isLastPhase ? "Apply update" : "Next phase"} <ChevronRight size={15}/>
        </button>
        <button type="button" className="btn" onClick={() => reset()}>
          <RotateCcw size={14}/> Reset
        </button>
      </div>
    </section>

    <section className="mls-readouts" aria-label="Current sample and prediction">
      <div className="mls-readout">
        <span>Input sample</span>
        <strong>({fmt(trace.sample.x[0], 3)}, {fmt(trace.sample.x[1], 3)})</strong>
        <small>Seeded XOR dataset</small>
      </div>
      <div className="mls-readout">
        <span>Target class</span>
        <strong>{trace.sample.y === 0 ? "Class A" : "Class B"}</strong>
        <small>Ground-truth label</small>
      </div>
      <div className="mls-readout">
        <span>Predicted probability</span>
        <strong>A {fmt(trace.p[0], 3)} · B {fmt(trace.p[1], 3)}</strong>
        <small>Softmax output</small>
      </div>
      <div className="mls-readout">
        <span>Cross-entropy loss</span>
        <strong>{fmt(trace.loss, 4)}</strong>
        <small>Before parameter update</small>
      </div>
    </section>

    <section className="mls-metrics">
      <div className="mls-metrics-heading">
        <div><h4>Gradient and parameter update</h4><p>Values are from the current sample's actual SGD trace.</p></div>
        <span>{state.updates} committed updates · epoch {state.epoch + 1}</span>
      </div>
      <div className="mls-table-wrap">
        <table>
          <thead><tr><th>Layer</th><th>‖∇W‖₂</th><th>Mean |Δw|</th><th>Max |Δw|</th></tr></thead>
          <tbody>{layerStats.map((row) => <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td>{metric(row.gradientNorm)}</td>
            <td>{metric(row.meanDelta)}</td>
            <td>{metric(row.maxDelta)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="mls-update-note">The update shown is Δw = −η · ∂L/∂w. During the final phase the network edges switch to the updated weights; the edge tooltip retains the gradient and update for inspection.</p>
    </section>

    <section className="mls-controls" aria-label="Network configuration">
      <div className="mls-control">
        <span>Hidden layers</span>
        <div className="mls-segmented">
          {layerOptions.map((value) => <button key={value} type="button" aria-pressed={state.layers === value}
            onClick={() => reset({ layers: value })}>{value}</button>)}
        </div>
      </div>
      <div className="mls-control">
        <span>Units per layer</span>
        <div className="mls-segmented">
          {widthOptions.map((value) => <button key={value} type="button" aria-pressed={state.width === value}
            onClick={() => reset({ width: value })}>{value}</button>)}
        </div>
      </div>
      <div className="mls-control">
        <label htmlFor="mls-activation">Activation function</label>
        <select id="mls-activation" value={state.activation}
          onChange={(event) => reset({ activation: event.target.value as Activation })}>
          {activationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <small>{activations[state.activation].derivative} · {activations[state.activation].name}</small>
      </div>
      <div className="mls-control mls-rate">
        <label htmlFor="mls-rate">Learning rate η <output>{state.rate.toFixed(2)}</output></label>
        <input id="mls-rate" type="range" min="0.01" max="0.5" step="0.01" value={state.rate}
          onChange={(event) => { setPlaying(false); dispatch({ type: "rate", rate: Number(event.target.value) }); }}/>
        <small>Changing η recalculates the pending update without changing the current weights.</small>
      </div>
    </section>

    <footer className="mls-footer">
      <span>Seed {state.seed} · Sample {state.cursor + 1} / {state.data.length} · {state.width} units × {state.layers} hidden layer{state.layers > 1 ? "s" : ""}</span>
      <Link href="/lab/mlp" className="text-link">Open full MLP laboratory <ChevronRight size={14}/></Link>
    </footer>
    <p className="mls-disclaimer">This experiment uses a deterministic synthetic XOR dataset, not field or production data. Numerical values are computed in-browser; only the motion of the flow dashes is illustrative.</p>
  </div></LocalizedContent>;
}
