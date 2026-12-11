"use client";

import { LocalizedContent } from "@/lib/localized-content";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play, RotateCcw, StepForward } from "lucide-react";
import {
  DEFAULT_FIELD_CONFIG, DEFAULT_FIELD_STEPS, FIELD_GRID_SIZE, PinnFieldSession,
  type PinnFieldConfig, type PinnFieldSnapshot, type XYPoint,
} from "@/lib/pinn/field2d";

const CHUNK = 25;
const fmt = (value: number, digits = 4) => (value < 0 ? "−" : "") + Math.abs(value).toFixed(digits);

function colorFor(value: number, maxAbs: number) {
  const neutral = [247, 245, 239], target = value < 0 ? [91, 120, 145] : [195, 103, 75];
  const t = Math.min(1, Math.abs(value) / Math.max(maxAbs, 1e-9));
  return "rgb(" + neutral.map((base, i) => Math.round(base + (target[i] - base) * t)).join(",") + ")";
}
function robustRange(values: number[]) {
  const sorted = values.map(Math.abs).sort((a, b) => a - b);
  return Math.max(1e-6, sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.97))] || 1e-6);
}

function Heatmap({ title, subtitle, values, range, points, pointKind, boundary = false }: {
  title: string; subtitle: string; values: number[]; range: number; points?: XYPoint[];
  pointKind?: "observation" | "collocation"; boundary?: boolean;
}) {
  const cell = 300 / FIELD_GRID_SIZE;
  return <LocalizedContent><figure className="pfl-heatmap">
    <figcaption><strong>{title}</strong><span>{subtitle}</span></figcaption>
    <svg viewBox="0 0 300 300" role="img" aria-label={title + " heatmap"}>
      {values.map((value, index) => {
        const row = Math.floor(index / FIELD_GRID_SIZE), column = index % FIELD_GRID_SIZE;
        return <rect key={index} x={column * cell} y={(FIELD_GRID_SIZE - 1 - row) * cell}
          width={cell + 0.25} height={cell + 0.25} fill={colorFor(value, range)}/>;
      })}
      {boundary && <rect x="1" y="1" width="298" height="298" fill="none" stroke="#343b3d" strokeWidth="2.2"/>}
      {points?.map((point, index) => <circle key={index} cx={point.x * 300} cy={(1 - point.y) * 300}
        r={pointKind === "observation" ? 3.1 : 2} fill={pointKind === "observation" ? "#252522" : "#fff"}
        stroke={pointKind === "observation" ? "#fff" : "#5c6870"} strokeWidth={pointKind === "observation" ? 1.1 : .7}
        fillOpacity={pointKind === "collocation" ? .7 : 1}/>)}
    </svg>
    <div className="pfl-axis"><span>y = 1</span><span>x: 0 → 1</span><span>y = 0</span></div>
  </figure></LocalizedContent>;
}

function LayerTrace({ snapshot }: { snapshot: PinnFieldSnapshot }) {
  const { layerSizes, trace, parameterCount } = snapshot.network;
  const residual = trace.uxx + trace.uyy + 2 * Math.PI * Math.PI;
  return <LocalizedContent><section className="pfl-panel">
    <div className="pfl-panel-heading">
      <div><h4>Inside the neural field</h4><p>Actual neuron activations at (x, y) = (0.50, 0.50), from the current trained PINN.</p></div>
      <span>{parameterCount.toLocaleString("en")} parameters</span>
    </div>
    <div className="pfl-network">
      {layerSizes.map((size, layer) => {
        const values = trace.layers[layer].values, max = Math.max(.1, ...values.map(Math.abs));
        const label = layer === 0 ? "Input" : layer === layerSizes.length - 1 ? "Output" : "Hidden " + layer;
        const meanAbs = (key: "values" | "dx" | "dy" | "dxx" | "dyy") =>
          trace.layers[layer][key].reduce((sum, value) => sum + Math.abs(value), 0) / Math.max(1, size);
        return <div className="pfl-layer" key={layer}>
          <div className="pfl-layer-heading"><strong>{label}</strong><span>{size} {size === 1 ? "unit" : "units"}</span></div>
          <div className="pfl-neurons">{values.map((value, index) => <i key={index}
            title={"Neuron " + (index + 1) + ": " + value.toFixed(5)}
            style={{ height: Math.max(4, Math.abs(value) / max * 30) + "px", background: value < 0 ? "#5b7891" : "#c3674b", opacity: .35 + .65 * Math.abs(value) / max }}/>)}</div>
          <small>mean |a| {meanAbs("values").toFixed(3)}</small>
          <small>mean |aₓ| {meanAbs("dx").toFixed(3)} · |aᵧ| {meanAbs("dy").toFixed(3)}</small>
          <small>mean |aₓₓ| {meanAbs("dxx").toFixed(3)} · |aᵧᵧ| {meanAbs("dyy").toFixed(3)}</small>
        </div>;
      })}
    </div>
    <div className="pfl-operator-grid">
      {[
        ["u", trace.u], ["uₓ", trace.ux], ["uᵧ", trace.uy],
        ["uₓₓ", trace.uxx], ["uᵧᵧ", trace.uyy], ["PDE residual", residual],
      ].map(([label, value]) => <div className="pfl-operator" key={String(label)}>
        <span>{label}</span><strong>{fmt(Number(value), 5)}</strong>
      </div>)}
    </div>
    <p className="pfl-note">Derivative channels are propagated analytically through the tanh layers. The PDE residual is evaluated at the domain centre, not approximated from neighbouring grid cells.</p>
  </section></LocalizedContent>;
}

function BoundaryPanel({ snapshot }: { snapshot: PinnFieldSnapshot }) {
  const rows: [string, keyof PinnFieldSnapshot["boundaryByEdge"]][] = [
    ["Left · x = 0", "left"], ["Right · x = 1", "right"],
    ["Bottom · y = 0", "bottom"], ["Top · y = 1", "top"],
  ];
  const maxAbs = Math.max(...Object.values(snapshot.boundaryByEdge).map((item) => item.maxAbs));
  return <LocalizedContent><section className="pfl-panel">
    <div className="pfl-panel-heading">
      <div><h4>Dirichlet boundary conditions</h4><p>u = 0 on all four edges of the unit square.</p></div>
      <span>{snapshot.boundary.length} boundary samples</span>
    </div>
    <div className="pfl-boundary-grid">{rows.map(([label, edge]) => <div className="pfl-boundary-card" key={edge}>
      <span>{label}</span><strong>{fmt(snapshot.boundaryByEdge[edge].rms, 5)}</strong><small>RMS boundary violation</small>
    </div>)}</div>
    <p className="pfl-note">Overall boundary RMS: <strong>{fmt(snapshot.boundaryRms, 5)}</strong> · maximum absolute boundary value: <strong>{fmt(maxAbs, 5)}</strong>.</p>
  </section></LocalizedContent>;
}

function LossHistory({ snapshot }: { snapshot: PinnFieldSnapshot }) {
  const history = snapshot.history;
  const series = [
    { name: "Data-only loss", color: "#5b7891", values: history.map((p) => p.dataOnly) },
    { name: "PINN data", color: "#c3674b", values: history.map((p) => p.pinn.data) },
    { name: "PDE residual", color: "#b08a58", values: history.map((p) => p.pinn.pde) },
    { name: "Boundary", color: "#718b68", values: history.map((p) => p.pinn.boundary) },
  ];
  const logs = series.flatMap((s) => s.values).map((v) => Math.log10(Math.max(v, 1e-9)));
  const low = Math.min(-8, Math.floor(Math.min(...logs))), high = Math.max(0, Math.ceil(Math.max(...logs)));
  const x = (step: number) => 12 + step / DEFAULT_FIELD_STEPS * 616;
  const y = (value: number) => 104 - (Math.log10(Math.max(value, 1e-9)) - low) / Math.max(1, high - low) * 88;
  return <LocalizedContent><section className="pfl-panel">
    <div className="pfl-panel-heading"><div><h4>Training objective</h4><p>Log scale · each point averages 25 optimizer steps.</p></div><span>Step {snapshot.step.toLocaleString("en")}</span></div>
    <svg className="pfl-loss-chart" viewBox="0 0 640 128" role="img" aria-label="PINN data, PDE and boundary loss history">
      {Array.from({ length: Math.min(6, high - low + 1) }, (_, index) => {
        const exponent = low + index * Math.max(1, Math.floor((high - low) / 5));
        return <g key={index}><line x1="12" x2="628" y1={y(10 ** exponent)} y2={y(10 ** exponent)}/><text x="8" y={y(10 ** exponent) - 3}>10^{exponent}</text></g>;
      })}
      {series.map((s) => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round"
        points={history.map((p, i) => x(p.step) + "," + y(s.values[i])).join(" ")}/>)}
    </svg>
    <div className="pfl-loss-legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }}/>{s.name}</span>)}</div>
    <div className="pfl-current-losses">
      <div><span>Data loss</span><strong>{fmt(snapshot.losses.pinn.data, 6)}</strong></div>
      <div><span>Weighted PDE loss</span><strong>{fmt(snapshot.losses.pinn.pde, 6)}</strong></div>
      <div><span>Weighted boundary loss</span><strong>{fmt(snapshot.losses.pinn.boundary, 6)}</strong></div>
      <div><span>Total PINN loss</span><strong>{fmt(snapshot.losses.pinn.total, 6)}</strong></div>
    </div>
  </section></LocalizedContent>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <LocalizedContent><div className="pfl-metric"><span>{label}</span><strong>{value}</strong><small>{hint}</small></div></LocalizedContent>;
}

export function PinnFieldLab() {
  const [config, setConfig] = useState<PinnFieldConfig>(DEFAULT_FIELD_CONFIG);
  const sessionRef = useRef<PinnFieldSession | null>(null);
  if (!sessionRef.current) sessionRef.current = new PinnFieldSession(config);
  const [snapshot, setSnapshot] = useState<PinnFieldSnapshot>(() => sessionRef.current!.snapshot());
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      const session = sessionRef.current!;
      session.trainSteps(Math.min(CHUNK, DEFAULT_FIELD_STEPS - session.step));
      const next = session.snapshot();
      setSnapshot(next);
      if (next.step >= DEFAULT_FIELD_STEPS) setPlaying(false);
    }, 16);
    return () => window.clearTimeout(timer);
  }, [playing, snapshot.step]);

  const reset = (patch: Partial<PinnFieldConfig> = {}) => {
    setPlaying(false);
    const nextConfig = { ...config, ...patch };
    const nextSession = new PinnFieldSession(nextConfig);
    sessionRef.current = nextSession;
    setConfig(nextConfig);
    setSnapshot(nextSession.snapshot());
  };
  const stepOnce = () => {
    setPlaying(false);
    const session = sessionRef.current!;
    session.trainSteps(Math.min(CHUNK, DEFAULT_FIELD_STEPS - session.step));
    setSnapshot(session.snapshot());
  };
  const toggleTraining = () => {
    if (playing) { setPlaying(false); return; }
    if (snapshot.step >= DEFAULT_FIELD_STEPS) reset();
    setPlaying(true);
  };

  const errorField = snapshot.pinn.map((value, index) => value - snapshot.exact[index]);
  const progress = snapshot.step / DEFAULT_FIELD_STEPS;

  return <LocalizedContent><div className="pfl-shell">
    <header className="pfl-intro">
      <div><span className="pfl-eyebrow">LIVE SCIENTIFIC ML · 2D PINN</span>
        <h3>Learn a physical field, not just scattered points</h3>
        <p>A neural network approximates a 2D solution field. Train it against sparse observations, the Poisson equation at collocation points, and zero-valued Dirichlet boundaries. Heatmaps and residuals are recomputed from the current network.</p>
        <div className="pfl-equation"><strong>∇²u + 2π² sin(πx) sin(πy) = 0</strong><span>u(x,y) = sin(πx) sin(πy) · u = 0 on ∂Ω</span></div>
      </div>
      <span className="pfl-live-tag"><i/> Live field solver</span>
    </header>

    <div className="pfl-metrics">
      <Metric label="Optimizer steps" value={snapshot.step.toLocaleString("en")} hint={"of " + DEFAULT_FIELD_STEPS.toLocaleString("en")}/>
      <Metric label="PINN field RMSE" value={fmt(snapshot.rmsePinn, 4)} hint="against analytic solution"/>
      <Metric label="PDE residual RMS" value={fmt(snapshot.residualRms, 4)} hint="over the 25 × 25 grid"/>
      <Metric label="Boundary RMS" value={fmt(snapshot.boundaryRms, 5)} hint="u = 0 on four edges"/>
    </div>

    <section className="pfl-panel pfl-fields">
      <div className="pfl-panel-heading"><div><h4>Solution and residual fields</h4><p>All maps use the same [0, 1] × [0, 1] spatial domain.</p></div><span>{FIELD_GRID_SIZE} × {FIELD_GRID_SIZE} evaluation grid</span></div>
      <div className="pfl-heatmap-grid">
        <Heatmap title="PINN prediction uθ" subtitle="current network" values={snapshot.pinn} range={1} points={snapshot.observations} pointKind="observation" boundary/>
        <Heatmap title="Analytic solution" subtitle="reference field" values={snapshot.exact} range={1}/>
        <Heatmap title="PDE residual r(x,y)" subtitle="uₓₓ + uᵧᵧ + source" values={snapshot.residual} range={robustRange(snapshot.residual)} points={snapshot.collocation} pointKind="collocation"/>
        <Heatmap title="Prediction error" subtitle="uθ − uexact" values={errorField} range={robustRange(errorField)}/>
      </div>
      <div className="pfl-map-legend"><span><i className="pfl-neg"/> Negative</span><span><i className="pfl-zero"/> Near zero</span><span><i className="pfl-pos"/> Positive</span>
        <small>White dots: PDE collocation points · dark dots: observation samples · outline: Dirichlet boundary.</small></div>
      <p className="pfl-note">Grid residual RMS: <strong>{fmt(snapshot.residualRms, 5)}</strong> · collocation residual RMS: <strong>{fmt(snapshot.collocationResidualRms, 5)}</strong>. Residual is evaluated using exact network derivatives; only the marked collocation locations are directly penalised during training.</p>
    </section>

    <LayerTrace snapshot={snapshot}/>
    <BoundaryPanel snapshot={snapshot}/>
    <LossHistory snapshot={snapshot}/>

    <section className="pfl-controls">
      <div className="pfl-control"><label htmlFor="pfl-data">Sparse observations</label>
        <select id="pfl-data" value={config.observations} onChange={(e) => reset({ observations: Number(e.target.value) })}>
          {[8, 16, 24, 40].map((v) => <option key={v} value={v}>{v} points</option>)}</select></div>
      <div className="pfl-control"><label htmlFor="pfl-collocation">PDE collocation points</label>
        <select id="pfl-collocation" value={config.collocation} onChange={(e) => reset({ collocation: Number(e.target.value) })}>
          {[32, 64, 128, 256].map((v) => <option key={v} value={v}>{v} points</option>)}</select></div>
      <div className="pfl-control"><label htmlFor="pfl-pde-weight">PDE weight λₚ <output>{config.lambdaPde}</output></label>
        <select id="pfl-pde-weight" value={config.lambdaPde} onChange={(e) => reset({ lambdaPde: Number(e.target.value) })}>
          {[0.001, 0.01, 0.1].map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
      <div className="pfl-control"><label htmlFor="pfl-bc-weight">Boundary weight λᵦ <output>{config.lambdaBoundary}</output></label>
        <select id="pfl-bc-weight" value={config.lambdaBoundary} onChange={(e) => reset({ lambdaBoundary: Number(e.target.value) })}>
          {[0.1, 1, 10].map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
      <div className="pfl-control"><label htmlFor="pfl-noise">Observation noise σ <output>{config.noise.toFixed(3)}</output></label>
        <input id="pfl-noise" type="range" min="0" max="0.03" step="0.001" value={config.noise} onChange={(e) => reset({ noise: Number(e.target.value) })}/></div>
      <div className="pfl-control"><label htmlFor="pfl-seed">Random seed</label>
        <input id="pfl-seed" type="number" min="0" max="999999" value={config.seed} onChange={(e) => reset({ seed: Math.max(0, Math.min(999999, Number(e.target.value) || 0)) })}/></div>
    </section>

    <div className="pfl-actions">
      <button type="button" className="pfl-button pfl-primary" onClick={toggleTraining}>
        {playing ? <><Pause size={15}/> Pause training</> : <><Play size={15}/> {snapshot.step >= DEFAULT_FIELD_STEPS ? "Train again" : "Train PINN"}</>}
      </button>
      <button type="button" className="pfl-button" onClick={stepOnce} disabled={playing || snapshot.step >= DEFAULT_FIELD_STEPS}><StepForward size={14}/> Step 25</button>
      <button type="button" className="pfl-button" onClick={() => reset()}><RotateCcw size={14}/> Reset</button>
      <div className="pfl-progress"><span>{Math.round(progress * 100)}% complete</span><i><b style={{ width: progress * 100 + "%" }}/></i></div>
      <Link className="pfl-link" href="/lab/pinn">Open 1D oscillator & inverse-problem lab <ArrowRight size={14}/></Link>
    </div>
    <p className="pfl-disclaimer">This is a synthetic 2D Poisson boundary-value problem with a known analytic solution, not a geophysical production dataset. It demonstrates PDE residual collocation and Dirichlet boundary penalties. Initial conditions are demonstrated separately in the 1D damped-oscillator experiment.</p>
  </div></LocalizedContent>;
}
