"use client";

import { LocalizedContent } from "@/lib/localized-content";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, StepForward, Waves } from "lucide-react";
import {
  AcousticWaveSession, DEFAULT_WAVE_CONFIG, DEFAULT_WAVE_STEPS, WAVE_GRID_SIZE,
  WAVE_SPONGE_THICKNESS,
  type AcousticWaveConfig, type AcousticWaveSnapshot, type WaveBoundaryEdge,
} from "@/lib/pinn/wave3d";

const CHUNK = 5;
const fmt = (value: number, digits = 4) => (value < 0 ? "−" : "") + Math.abs(value).toFixed(digits);
const clampRange = (values: number[]) => {
  const sorted = values.map(Math.abs).sort((a, b) => a - b);
  return Math.max(1e-7, sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * .97))] || 1e-7);
};
function colorFor(value: number, range: number) {
  const neutral = [247, 245, 239], target = value < 0 ? [91, 120, 145] : [195, 103, 75];
  const t = Math.min(1, Math.abs(value) / Math.max(range, 1e-9));
  return "rgb(" + neutral.map((base, i) => Math.round(base + (target[i] - base) * t)).join(",") + ")";
}

function WaveHeatmap({ title, subtitle, values, range, observations, collocation, source, sponge = false }: {
  title: string; subtitle: string; values: number[]; range: number;
  observations?: { x: number; y: number }[]; collocation?: { x: number; y: number }[];
  source?: { x: number; y: number }; sponge?: boolean;
}) {
  const cell = 300 / WAVE_GRID_SIZE;
  return <LocalizedContent><figure className="pwl-heatmap">
    <figcaption><strong>{title}</strong><span>{subtitle}</span></figcaption>
    <svg viewBox="0 0 300 300" role="img" aria-label={title + " wavefield"}>
      {values.map((value, index) => {
        const row = Math.floor(index / WAVE_GRID_SIZE), column = index % WAVE_GRID_SIZE;
        return <rect key={index} x={column * cell} y={(WAVE_GRID_SIZE - 1 - row) * cell}
          width={cell + .25} height={cell + .25} fill={colorFor(value, range)}/>;
      })}
      {sponge && <rect x="1" y="1" width="298" height="298" fill="none" stroke="#343b3d" strokeWidth="2"/>}
      {sponge && <rect x={WAVE_SPONGE_THICKNESS * 300} y={WAVE_SPONGE_THICKNESS * 300}
        width={(1 - 2 * WAVE_SPONGE_THICKNESS) * 300} height={(1 - 2 * WAVE_SPONGE_THICKNESS) * 300}
        fill="none" stroke="#718b68" strokeWidth="1.3" strokeDasharray="4 3"/>}
      {collocation?.map((p, i) => <circle key={"c" + i} cx={p.x * 300} cy={(1 - p.y) * 300}
        r="2" fill="#fff" stroke="#53616a" strokeWidth=".7" fillOpacity=".8"/>)}
      {observations?.map((p, i) => <circle key={"o" + i} cx={p.x * 300} cy={(1 - p.y) * 300}
        r="3" fill="#252522" stroke="#fff" strokeWidth="1"/>)}
      {source && <g transform={"translate(" + source.x * 300 + " " + (1 - source.y) * 300 + ")"}>
        <circle r="5.5" fill="#f2d37a" stroke="#59472a" strokeWidth="1.3"/>
        <path d="M-9 0H9 M0-9V9" stroke="#59472a" strokeWidth="1.2"/>
      </g>}
    </svg>
    <div className="pwl-axis"><span>y = 1</span><span>x: 0 → 1</span><span>y = 0</span></div>
  </figure></LocalizedContent>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <LocalizedContent><div className="pwl-metric"><span>{label}</span><strong>{value}</strong><small>{hint}</small></div></LocalizedContent>;
}

function WaveNetworkTrace({ snapshot }: { snapshot: AcousticWaveSnapshot }) {
  const { layerSizes, trace, parameterCount } = snapshot.network;
  return <LocalizedContent><section className="pwl-panel">
    <div className="pwl-panel-heading">
      <div><h4>Inside the spatiotemporal network</h4><p>Actual activations and derivative channels at x = 0.50, y = 0.50 and the selected time.</p></div>
      <span>{parameterCount.toLocaleString("en")} parameters</span>
    </div>
    <div className="pwl-network">{layerSizes.map((size, layer) => {
      const values = trace.layers[layer].values, max = Math.max(.1, ...values.map(Math.abs));
      const label = layer === 0 ? "Input" : layer === layerSizes.length - 1 ? "Output" : "Hidden " + layer;
      const meanAbs = (key: "values" | "dx" | "dy" | "dt" | "dxx" | "dyy" | "dtt") =>
        trace.layers[layer][key].reduce((sum, value) => sum + Math.abs(value), 0) / Math.max(1, size);
      return <div className="pwl-layer" key={layer}>
        <div className="pwl-layer-heading"><strong>{label}</strong><span>{size} {size === 1 ? "unit" : "units"}</span></div>
        <div className="pwl-neurons">{values.map((value, i) => <i key={i}
          title={"Neuron " + (i + 1) + ": " + value.toFixed(5)}
          style={{ height: Math.max(4, Math.abs(value) / max * 30) + "px", background: value < 0 ? "#5b7891" : "#c3674b", opacity: .35 + .65 * Math.abs(value) / max }}/>)}</div>
        <small>mean |a| {meanAbs("values").toFixed(3)}</small>
        <small>|aₓ| {meanAbs("dx").toFixed(3)} · |aᵧ| {meanAbs("dy").toFixed(3)} · |aₜ| {meanAbs("dt").toFixed(3)}</small>
        <small>|aₓₓ| {meanAbs("dxx").toFixed(3)} · |aᵧᵧ| {meanAbs("dyy").toFixed(3)} · |aₜₜ| {meanAbs("dtt").toFixed(3)}</small>
      </div>;
    })}</div>
    <div className="pwl-operator-grid">
      {[
        ["u", trace.u], ["uₓ", trace.ux], ["uᵧ", trace.uy], ["uₜ", trace.ut],
        ["uₓₓ", trace.uxx], ["uᵧᵧ", trace.uyy], ["uₜₜ", trace.utt],
        ["PDE residual", snapshot.centreResidual],
      ].map(([label, value]) => <div className="pwl-operator" key={String(label)}>
        <span>{label}</span><strong>{fmt(Number(value), 5)}</strong>
      </div>)}
    </div>
    <p className="pwl-note">The three first derivatives and three diagonal second derivatives are propagated analytically through the tanh network. The reverse pass differentiates the PDE loss through uₜₜ, uₓₓ and uᵧᵧ; no finite-difference derivative is used in training.</p>
  </section></LocalizedContent>;
}

function ConstraintPanel({ snapshot }: { snapshot: AcousticWaveSnapshot }) {
  const edges: [string, WaveBoundaryEdge][] = [
    ["Left · x = 0", "left"], ["Right · x = 1", "right"],
    ["Bottom · y = 0", "bottom"], ["Top · y = 1", "top"],
  ];
  return <LocalizedContent><section className="pwl-panel">
    <div className="pwl-panel-heading"><div><h4>Initial and boundary constraints</h4><p>Zero initial displacement and velocity; zero-valued outer boundary with a damped sponge layer inside it.</p></div></div>
    <div className="pwl-constraint-grid">
      <div><span>Initial displacement RMS</span><strong>{fmt(snapshot.initialDisplacementRms, 5)}</strong></div>
      <div><span>Initial velocity RMS · T·uₜ</span><strong>{fmt(snapshot.initialVelocityRms, 5)}</strong></div>
      <div><span>Overall boundary RMS</span><strong>{fmt(snapshot.boundaryRms, 5)}</strong></div>
    </div>
    <div className="pwl-edge-grid">{edges.map(([label, edge]) => <div className="pwl-edge" key={edge}>
      <span>{label}</span><strong>{fmt(snapshot.boundaryByEdge[edge].rms, 5)}</strong>
    </div>)}</div>
    <p className="pwl-note">The dashed inner outline in the wavefield maps marks the {Math.round(WAVE_SPONGE_THICKNESS * 100)}% sponge-layer thickness on each side. This is a quadratic damping sponge, not a PML formulation.</p>
  </section></LocalizedContent>;
}

function WaveLossHistory({ snapshot }: { snapshot: AcousticWaveSnapshot }) {
  const history = snapshot.history;
  const series = [
    { name: "Data-only", color: "#5b7891", values: history.map((p) => p.dataOnly) },
    { name: "PINN data", color: "#c3674b", values: history.map((p) => p.pinn.data) },
    { name: "PDE residual", color: "#b08a58", values: history.map((p) => p.pinn.pde) },
    { name: "Initial conditions", color: "#718b68", values: history.map((p) => p.pinn.initial) },
    { name: "Boundary", color: "#8c789c", values: history.map((p) => p.pinn.boundary) },
  ];
  const logs = series.flatMap((s) => s.values).map((v) => Math.log10(Math.max(v, 1e-9)));
  const low = Math.min(-8, Math.floor(Math.min(...logs))), high = Math.max(0, Math.ceil(Math.max(...logs)));
  const x = (step: number) => 12 + step / DEFAULT_WAVE_STEPS * 616;
  const y = (value: number) => 104 - (Math.log10(Math.max(value, 1e-9)) - low) / Math.max(1, high - low) * 88;
  return <LocalizedContent><section className="pwl-panel">
    <div className="pwl-panel-heading"><div><h4>Composite training objective</h4><p>Log scale · each point averages 25 optimizer steps.</p></div><span>Step {snapshot.step.toLocaleString("en")}</span></div>
    <svg className="pwl-loss-chart" viewBox="0 0 640 128" role="img" aria-label="Acoustic PINN data, PDE, initial and boundary loss history">
      {Array.from({ length: Math.min(6, high - low + 1) }, (_, i) => {
        const exponent = low + i * Math.max(1, Math.floor((high - low) / 5));
        return <g key={i}><line x1="12" x2="628" y1={y(10 ** exponent)} y2={y(10 ** exponent)}/><text x="8" y={y(10 ** exponent) - 3}>10^{exponent}</text></g>;
      })}
      {series.map((s) => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round"
        points={history.map((p, i) => x(p.step) + "," + y(s.values[i])).join(" ")}/>)}
    </svg>
    <div className="pwl-loss-legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }}/>{s.name}</span>)}</div>
    <div className="pwl-loss-values">
      <div><span>Data</span><strong>{fmt(snapshot.losses.pinn.data, 6)}</strong></div>
      <div><span>Weighted PDE</span><strong>{fmt(snapshot.losses.pinn.pde, 6)}</strong></div>
      <div><span>Initial conditions</span><strong>{fmt(snapshot.losses.pinn.initial, 6)}</strong></div>
      <div><span>Boundary</span><strong>{fmt(snapshot.losses.pinn.boundary, 6)}</strong></div>
      <div><span>Total PINN</span><strong>{fmt(snapshot.losses.pinn.total, 6)}</strong></div>
    </div>
  </section></LocalizedContent>;
}

export function AcousticWaveLab() {
  const [config, setConfig] = useState<AcousticWaveConfig>(DEFAULT_WAVE_CONFIG);
  const sessionRef = useRef<AcousticWaveSession | null>(null);
  if (!sessionRef.current) sessionRef.current = new AcousticWaveSession(config);
  const [timeIndex, setTimeIndex] = useState(0);
  const [snapshot, setSnapshot] = useState<AcousticWaveSnapshot>(() => sessionRef.current!.snapshot(0));
  const [training, setTraining] = useState(false);
  const [wavePlaying, setWavePlaying] = useState(false);

  useEffect(() => {
    if (!training) return;
    const timer = window.setTimeout(() => {
      const session = sessionRef.current!;
      session.trainSteps(Math.min(CHUNK, DEFAULT_WAVE_STEPS - session.step));
      const next = session.snapshot(timeIndex);
      setSnapshot(next);
      if (next.step >= DEFAULT_WAVE_STEPS) setTraining(false);
    }, 16);
    return () => window.clearTimeout(timer);
  }, [training, snapshot.step, timeIndex]);

  useEffect(() => {
    if (!wavePlaying) return;
    const timer = window.setTimeout(() => {
      setTimeIndex((current) => (current + 1) % sessionRef.current!.problem.frames.length);
    }, 65);
    return () => window.clearTimeout(timer);
  }, [wavePlaying, timeIndex]);

  useEffect(() => {
    setSnapshot(sessionRef.current!.snapshot(timeIndex));
  }, [timeIndex]);

  const reset = (patch: Partial<AcousticWaveConfig> = {}) => {
    setTraining(false); setWavePlaying(false);
    const nextConfig = { ...config, ...patch };
    const nextSession = new AcousticWaveSession(nextConfig);
    sessionRef.current = nextSession;
    setConfig(nextConfig); setTimeIndex(0); setSnapshot(nextSession.snapshot(0));
  };
  const stepOnce = () => {
    setTraining(false);
    const session = sessionRef.current!;
    session.trainSteps(Math.min(CHUNK, DEFAULT_WAVE_STEPS - session.step));
    setSnapshot(session.snapshot(timeIndex));
  };
  const toggleTraining = () => {
    if (training) { setTraining(false); return; }
    if (sessionRef.current!.step >= DEFAULT_WAVE_STEPS) reset();
    setTraining(true);
  };
  const toggleWave = () => {
    if (!wavePlaying && timeIndex >= snapshot.totalFrames - 1) setTimeIndex(0);
    setWavePlaying((value) => !value);
  };
  const progress = snapshot.step / DEFAULT_WAVE_STEPS;
  const waveProgress = snapshot.time / snapshot.duration;

  return <LocalizedContent><div className="pwl-shell">
    <header className="pwl-intro">
      <div><span className="pwl-eyebrow">LIVE SCIENTIFIC ML · 2D ACOUSTIC PINN</span>
        <h3>Watch a seismic wavefield evolve through space and time</h3>
        <p>A three-input neural field uθ(x, y, t) learns a source-driven acoustic wave equation. Compare its prediction with an independent finite-difference simulation, while tracking the PDE residual, initial conditions and absorbing-boundary behaviour.</p>
        <div className="pwl-equation">
          <strong>uₜₜ + 2σ(x,y)uₜ − c²(uₓₓ + uᵧᵧ) = s(x,y,t)</strong>
          <span>Ricker source · homogeneous velocity · quadratic sponge layer · zero initial conditions</span>
        </div>
      </div>
      <span className="pwl-live-tag"><Waves size={13}/> Wavefield solver</span>
    </header>

    <div className="pwl-metrics">
      <Metric label="Training steps" value={snapshot.step.toLocaleString("en")} hint={"of " + DEFAULT_WAVE_STEPS.toLocaleString("en")}/>
      <Metric label="PINN slice RMSE" value={fmt(snapshot.rmsePinn, 5)} hint={"FDTD reference · t = " + snapshot.time.toFixed(3)}/>
      <Metric label="Data-only RMSE" value={fmt(snapshot.rmseData, 5)} hint="same time slice and observations"/>
      <Metric label="PDE residual RMS" value={fmt(snapshot.residualRms, 5)} hint="selected time slice · normalized"/>
    </div>

    <section className="pwl-panel pwl-fields">
      <div className="pwl-panel-heading">
        <div><h4>Time-dependent wavefield</h4><p>FDTD is the numerical reference; the two neural networks are trained on the same sparse observations.</p></div>
        <span>{WAVE_GRID_SIZE} × {WAVE_GRID_SIZE} evaluation grid</span>
      </div>
      <div className="pwl-time-control">
        <div><label htmlFor="pwl-time">Simulation time</label><strong>t = {snapshot.time.toFixed(4)} s</strong></div>
        <input id="pwl-time" type="range" min="0" max={snapshot.totalFrames - 1} step="1" value={timeIndex}
          onChange={(e) => { setWavePlaying(false); setTimeIndex(Number(e.target.value)); }}/>
        <div className="pwl-time-meta"><span>0.000 s</span><span>{snapshot.duration.toFixed(3)} s</span></div>
      </div>
      <div className="pwl-heatmap-grid">
        <WaveHeatmap title="FDTD reference" subtitle="finite-difference forward model" values={snapshot.reference} range={snapshot.fieldScale}
          observations={snapshot.observationsAtTime} source={snapshot.source} sponge/>
        <WaveHeatmap title="PINN prediction" subtitle="current physics-informed network" values={snapshot.pinn} range={snapshot.fieldScale}
          observations={snapshot.observationsAtTime} source={snapshot.source} sponge/>
        <WaveHeatmap title="Data-only network" subtitle="no governing-equation penalty" values={snapshot.dataOnly} range={snapshot.fieldScale}
          observations={snapshot.observationsAtTime} source={snapshot.source}/>
        <WaveHeatmap title="PDE residual" subtitle="normalized wave-equation residual" values={snapshot.residual} range={clampRange(snapshot.residual)}
          collocation={snapshot.collocationAtTime} source={snapshot.source}/>
        <WaveHeatmap title="PINN prediction error" subtitle="uθ − uFDTD" values={snapshot.error} range={clampRange(snapshot.error)}/>
      </div>
      <div className="pwl-legend">
        <span><i className="pwl-neg"/> Negative</span><span><i className="pwl-zero"/> Near zero</span><span><i className="pwl-pos"/> Positive</span>
        <small>Dark dots: observations near the selected time · white dots: PDE collocation points · yellow cross: source · dashed outline: sponge-layer inner edge.</small>
      </div>
      <p className="pwl-note">The reference field is generated by a second-order-in-time, five-point finite-difference scheme with a CFL-stable time step. PINN derivatives are evaluated analytically from the network. The residual map is diagnostic throughout the slice; only sampled collocation points enter the PDE loss.</p>
    </section>

    <WaveNetworkTrace snapshot={snapshot}/>
    <ConstraintPanel snapshot={snapshot}/>
    <WaveLossHistory snapshot={snapshot}/>

    <section className="pwl-controls">
      <div className="pwl-control"><label htmlFor="pwl-velocity">Acoustic velocity c</label>
        <select id="pwl-velocity" value={config.velocity} onChange={(e) => reset({ velocity: Number(e.target.value) })}>
          {[0.8, 1, 1.2].map((v) => <option key={v} value={v}>{v.toFixed(1)} units/s</option>)}</select></div>
      <div className="pwl-control"><label htmlFor="pwl-frequency">Ricker dominant frequency</label>
        <select id="pwl-frequency" value={config.frequency} onChange={(e) => reset({ frequency: Number(e.target.value) })}>
          {[3, 4, 5].map((v) => <option key={v} value={v}>{v} Hz</option>)}</select></div>
      <div className="pwl-control"><label htmlFor="pwl-observations">Sparse observations</label>
        <select id="pwl-observations" value={config.observations} onChange={(e) => reset({ observations: Number(e.target.value) })}>
          {[32, 72, 128].map((v) => <option key={v} value={v}>{v} points</option>)}</select></div>
      <div className="pwl-control"><label htmlFor="pwl-collocation">PDE collocation points</label>
        <select id="pwl-collocation" value={config.collocation} onChange={(e) => reset({ collocation: Number(e.target.value) })}>
          {[96, 192, 320].map((v) => <option key={v} value={v}>{v} points</option>)}</select></div>
      <div className="pwl-control"><label htmlFor="pwl-pde-weight">PDE weight λₚ <output>{config.lambdaPde}</output></label>
        <select id="pwl-pde-weight" value={config.lambdaPde} onChange={(e) => reset({ lambdaPde: Number(e.target.value) })}>
          {[0.05, 0.2, 0.5].map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
      <div className="pwl-control"><label htmlFor="pwl-noise">Observation noise σ <output>{config.noise.toFixed(3)}</output></label>
        <input id="pwl-noise" type="range" min="0" max="0.03" step="0.001" value={config.noise}
          onChange={(e) => reset({ noise: Number(e.target.value) })}/></div>
      <div className="pwl-control"><label htmlFor="pwl-seed">Random seed</label>
        <input id="pwl-seed" type="number" min="0" max="999999" value={config.seed}
          onChange={(e) => reset({ seed: Math.max(0, Math.min(999999, Number(e.target.value) || 0)) })}/></div>
    </section>

    <div className="pwl-actions">
      <button type="button" className="pwl-button pwl-primary" onClick={toggleTraining}>
        {training ? <><Pause size={15}/> Pause training</> : <><Play size={15}/> {snapshot.step >= DEFAULT_WAVE_STEPS ? "Train again" : "Train PINN"}</>}
      </button>
      <button type="button" className="pwl-button" onClick={stepOnce} disabled={training || snapshot.step >= DEFAULT_WAVE_STEPS}><StepForward size={14}/> Step 5</button>
      <button type="button" className="pwl-button" onClick={toggleWave}>
        {wavePlaying ? <><Pause size={14}/> Pause wavefield</> : <><Play size={14}/> Play wavefield</>}
      </button>
      <button type="button" className="pwl-button" onClick={() => reset()}><RotateCcw size={14}/> Reset experiment</button>
      <div className="pwl-progress"><span>{Math.round(progress * 100)}% trained</span><i><b style={{ width: progress * 100 + "%" }}/></i></div>
      <div className="pwl-progress"><span>{Math.round(waveProgress * 100)}% time</span><i><b style={{ width: waveProgress * 100 + "%" }}/></i></div>
    </div>
    <p className="pwl-disclaimer">This is a synthetic constant-velocity acoustic experiment with an idealized point-like Ricker source and a quadratic sponge absorbing layer. FDTD is a numerical reference, not field data. The sponge is not a PML; the model does not yet include elastic mode conversion, heterogeneous velocity, free-surface physics, or real seismic acquisition geometry.</p>
  </div></LocalizedContent>;
}
