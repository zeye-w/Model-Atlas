"use client";

import { LocalizedContent } from "@/lib/localized-content";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { classes, dataset, type Sample } from "@/lib/cnn/training";
import { TrainingSession, type TrainingConfig, type TrainingSnapshot } from "@/lib/cnn/session";
import { inspectCnnKernel, inspectCnnSample, type CnnLayerId } from "@/lib/cnn/live-view";

function LinePlot({ values, label }: { values: number[]; label: string }) {
  const lo = Math.min(...values), hi = Math.max(...values), range = hi - lo || 1;
  const points = values.map((value, index) => {
    const x = values.length === 1 ? 0 : (index / (values.length - 1)) * 640;
    const y = 112 - ((value - lo) / range) * 88;
    return x + "," + y;
  }).join(" ");
  return <LocalizedContent><figure className="clv-plot">
    <figcaption>{label} · {values.length} values</figcaption>
    <svg viewBox="0 0 640 132" role="img" aria-label={label}>
      <line x1="0" x2="640" y1="112" y2="112" stroke="#e8e5dc"/>
      <polyline points={points} fill="none" stroke="#718b68" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
    <div className="clv-range"><span>min {lo.toFixed(3)}</span><span>max {hi.toFixed(3)}</span></div>
  </figure></LocalizedContent>;
}

function FeatureMapGrid({ maps, selected, onSelect }: {
  maps: number[][];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const max = Math.max(0.0001, ...maps.flat().map((value) => Math.abs(value)));
  return <LocalizedContent><div className="clv-filter-grid">
    {maps.map((map, index) => <button key={index} type="button" className={selected === index ? "is-selected" : ""}
      aria-pressed={selected === index} onClick={() => onSelect(index)}>
      <span>Filter {index + 1}</span>
      <div className="clv-mini-map">{map.map((value, i) => <i key={i}
        style={{ height: Math.max(2, Math.abs(value) / max * 27) + "px", opacity: 0.28 + 0.72 * Math.abs(value) / max }}/>)}</div>
    </button>)}
  </div></LocalizedContent>;
}

function ProbabilityBars({ probabilities }: { probabilities: number[] }) {
  return <LocalizedContent><div className="clv-probabilities">
    {probabilities.map((probability, index) => <div className="clv-prob-row" key={index}>
      <span>{classes[index]}</span>
      <div><i style={{ width: probability * 100 + "%" }}/></div>
      <strong>{(probability * 100).toFixed(1)}%</strong>
    </div>)}
  </div></LocalizedContent>;
}

export function CnnLiveStructure() {
  const [config, setConfig] = useState<TrainingConfig>({ seed: 42, rate: 0.05, batchSize: 16 });
  const sessionRef = useRef<TrainingSession | null>(null);
  if (!sessionRef.current) sessionRef.current = new TrainingSession(config);
  const [snapshot, setSnapshot] = useState<TrainingSnapshot>(() => sessionRef.current!.snapshot());
  const [sampleIndex, setSampleIndex] = useState(0);
  const [layer, setLayer] = useState<CnnLayerId>("first");
  const [filter, setFilter] = useState(0);
  const [channel, setChannel] = useState(0);

  const samples = useMemo(() => dataset(config.seed), [config.seed]);
  const sample: Sample = samples.test[Math.min(sampleIndex, samples.test.length - 1)];
  const inspection = useMemo(() => inspectCnnSample(snapshot.model, sample), [snapshot.model, sample]);
  const maps = layer === "first" ? inspection.firstActivated : inspection.secondActivated;
  const selectedFilter = Math.min(filter, maps.length - 1);
  const selectedMap = maps[selectedFilter];
  const inputChannels = layer === "first" ? 1 : 4;
  const selectedChannel = Math.min(channel, inputChannels - 1);
  const kernel = snapshot.trace ? inspectCnnKernel(snapshot.trace, layer, selectedFilter, selectedChannel) : null;
  const latest = snapshot.history[snapshot.history.length - 1];

  const reset = (patch: Partial<TrainingConfig> = {}) => {
    const next = { ...config, ...patch };
    setConfig(next);
    sessionRef.current = new TrainingSession(next);
    setSnapshot(sessionRef.current.snapshot());
    setSampleIndex(0);
    setLayer("first");
    setFilter(0);
    setChannel(0);
  };

  const trainBatch = () => {
    sessionRef.current!.step();
    setSnapshot(sessionRef.current!.snapshot());
  };
  const trainEpoch = () => {
    const session = sessionRef.current!;
    const targetEpoch = session.epoch + 1;
    while (session.epoch < targetEpoch) session.step();
    setSnapshot(session.snapshot());
  };

  const switchLayer = (next: CnnLayerId) => {
    setLayer(next);
    setFilter(0);
    setChannel(0);
  };

  return <LocalizedContent><div className="clv-shell">
    <header className="clv-intro">
      <div>
        <span className="clv-eyebrow">LIVE COMPUTATION · CNN</span>
        <h3>See what the filters actually extract</h3>
        <p>Feature maps are recalculated from a held-out waveform using the current model weights. Train a batch to change the filters, then inspect the resulting activations and gradients.</p>
      </div>
      <span className="clv-live-tag"><i/> Live feature maps</span>
    </header>

    <section className="clv-stage">
      <div className="clv-stage-head">
        <div><h4>Model pipeline</h4><p>1D CNN · 155 trainable parameters</p></div>
        <span>{snapshot.updates} updates · epoch {snapshot.history.length - 1}</span>
      </div>
      <div className="clv-pipeline">
        {[
          ["Input", "1 × 64", "signal"],
          ["Conv1D", "4 × 60", "first"],
          ["MaxPool", "4 × 30", "pool"],
          ["Conv1D", "8 × 28", "second"],
          ["Global average", "8", "features"],
          ["Dense + Softmax", "3", "output"],
        ].map((item, index) => <div className="clv-pipe-step" key={item[0]}>
          <strong>{item[0]}</strong><span>{item[1]}</span>
          {index < 5 && <i>→</i>}
        </div>)}
      </div>
      <div className="clv-sample-meta">
        <span>Held-out sample {sampleIndex + 1} / {samples.test.length}</span>
        <span>{classes[sample.label]}</span>
      </div>
      <LinePlot values={sample.signal} label="Input waveform"/>
      <div className="clv-layer-tabs" role="group" aria-label="Convolution layer">
        <button type="button" aria-pressed={layer === "first"} onClick={() => switchLayer("first")}>Conv1D 1 · 4 filters</button>
        <button type="button" aria-pressed={layer === "second"} onClick={() => switchLayer("second")}>Conv1D 2 · 8 filters</button>
      </div>
      <div className="clv-feature-heading">
        <div><h4>{layer === "first" ? "First convolution feature maps" : "Second convolution feature maps"}</h4>
          <p>ReLU activations · select a filter to inspect its response</p></div>
        <span>{maps.length} filters</span>
      </div>
      <FeatureMapGrid maps={maps} selected={selectedFilter} onSelect={setFilter}/>
      <LinePlot values={selectedMap} label={"Filter " + (selectedFilter + 1) + " activation map"}/>
      {layer === "first" && <LinePlot values={inspection.pooled.values[selectedFilter]} label="After max pooling · selected channel"/>}
      <div className="clv-prob-panel">
        <div><h4>Prediction from the current model</h4><p>Global average pooled features → dense layer → softmax</p></div>
        <ProbabilityBars probabilities={inspection.probabilities}/>
        <p className="clv-prediction">Predicted · {classes[inspection.probabilities.indexOf(Math.max(...inspection.probabilities))]} · True · {classes[sample.label]}</p>
      </div>
    </section>

    <section className="clv-kernel-panel">
      <div className="clv-feature-heading">
        <div><h4>Convolution kernel and training update</h4><p>Inspect the actual kernel weights and batch-mean gradients from the latest SGD update.</p></div>
        <span>{kernel ? "Measured update" : "Initial weights"}</span>
      </div>
      <div className="clv-kernel-controls">
        <label>Filter<select value={selectedFilter} onChange={(event) => setFilter(Number(event.target.value))}>
          {maps.map((_, index) => <option key={index} value={index}>Filter {index + 1}</option>)}
        </select></label>
        {inputChannels > 1 && <label>Input channel<select value={selectedChannel} onChange={(event) => setChannel(Number(event.target.value))}>
          {Array.from({ length: inputChannels }, (_, index) => <option key={index} value={index}>Channel {index + 1}</option>)}
        </select></label>}
      </div>
      {kernel ? <div className="clv-table-wrap"><table>
        <thead><tr><th>Tap</th><th>Weight before</th><th>Gradient</th><th>Weight after</th><th>Δw</th></tr></thead>
        <tbody>{kernel.before.map((weight, index) => <tr key={index}>
          <th scope="row">{index + 1}</th>
          <td>{weight.toFixed(5)}</td><td>{kernel.gradient[index].toFixed(5)}</td>
          <td>{kernel.after[index].toFixed(5)}</td><td>{kernel.delta[index].toFixed(5)}</td>
        </tr>)}</tbody>
      </table></div> : <p className="clv-note">Run one batch to reveal the exact gradient and before/after kernel values.</p>}
      <div className="clv-training-metrics">
        <span>Training loss <strong>{latest.train.loss.toFixed(4)}</strong></span>
        <span>Validation loss <strong>{latest.validation.loss.toFixed(4)}</strong></span>
        <span>Validation accuracy <strong>{(latest.validation.accuracy * 100).toFixed(1)}%</strong></span>
        {snapshot.trace && <span>Latest batch loss <strong>{snapshot.trace.loss.toFixed(4)}</strong></span>}
      </div>
    </section>

    <section className="clv-controls">
      <div className="clv-control">
        <label htmlFor="clv-sample">Test waveform</label>
        <select id="clv-sample" value={sampleIndex} onChange={(event) => setSampleIndex(Number(event.target.value))}>
          {samples.test.map((item, index) => <option key={item.id} value={index}>{index + 1} · {classes[item.label]}</option>)}
        </select>
      </div>
      <div className="clv-control">
        <label htmlFor="clv-rate">Learning rate η <output>{config.rate.toFixed(3)}</output></label>
        <input id="clv-rate" type="range" min="0.005" max="0.2" step="0.005" value={config.rate}
          onChange={(event) => reset({ rate: Number(event.target.value) })}/>
      </div>
      <div className="clv-control">
        <label htmlFor="clv-batch">Batch size</label>
        <select id="clv-batch" value={config.batchSize} onChange={(event) => reset({ batchSize: Number(event.target.value) })}>
          {[8, 16, 32].map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <div className="clv-control">
        <label htmlFor="clv-seed">Random seed</label>
        <input id="clv-seed" type="number" min="0" max="999999" value={config.seed}
          onChange={(event) => reset({ seed: Math.max(0, Math.min(999999, Number(event.target.value) || 0)) })}/>
      </div>
    </section>

    <div className="clv-actions">
      <button type="button" className="btn btn-primary" onClick={trainBatch}>Train one batch</button>
      <button type="button" className="btn" onClick={trainEpoch}>Train one epoch</button>
      <button type="button" className="btn" onClick={() => reset()}><RotateCcw size={14}/> Reset model</button>
      <Link href="/lab/cnn" className="text-link">Open full CNN laboratory <ArrowRight size={14}/></Link>
    </div>
    <p className="clv-disclaimer">The held-out waveform is generated by the same seeded synthetic dataset as the CNN laboratory. Feature maps use the current trained model; this is not a field seismic trace or a pretrained production network.</p>
  </div></LocalizedContent>;
}
