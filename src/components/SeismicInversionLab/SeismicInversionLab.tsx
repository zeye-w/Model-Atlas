"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, StepForward, Activity, RadioTower } from "lucide-react";
import {
  DEFAULT_SEISMIC_CONFIG, SeismicInversionSession,
  type SeismicSnapshot, type VelocityPreset,
} from "@/lib/seismic/acoustic2d";

const fmt = (value: number, digits = 5) => value.toFixed(digits);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function velocityColor(value: number) {
  const low = [195, 103, 75], high = [91, 120, 145];
  const t = clamp((value - DEFAULT_SEISMIC_CONFIG.velocityMin)
    / (DEFAULT_SEISMIC_CONFIG.velocityMax - DEFAULT_SEISMIC_CONFIG.velocityMin), 0, 1);
  return "rgb(" + low.map((v, i) => Math.round(v + (high[i] - v) * t)).join(",") + ")";
}
function amplitudeColor(value: number, scale: number) {
  const neutral = [247, 245, 239], target = value < 0 ? [91, 120, 145] : [195, 103, 75];
  const t = Math.min(1, Math.abs(value) / Math.max(scale, 1e-12));
  return "rgb(" + neutral.map((v, i) => Math.round(v + (target[i] - v) * t)).join(",") + ")";
}
function percentileScale(values: number[]) {
  const sorted = values.map(Math.abs).sort((a, b) => a - b);
  return Math.max(1e-12, sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.97))] || 1e-12);
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <div className="siv-metric"><span>{label}</span><strong>{value}</strong><small>{hint}</small></div>;
}

function VelocityMap({ title, subtitle, values, snapshot }: {
  title: string; subtitle: string; values: number[]; snapshot: SeismicSnapshot;
}) {
  const n = snapshot.gridSize, cellW = 320 / n, cellH = 210 / n;
  return <figure className="siv-map-card">
    <figcaption><strong>{title}</strong><span>{subtitle}</span></figcaption>
    <svg viewBox="0 0 320 232" role="img" aria-label={title + " velocity model"}>
      {values.map((value, i) => {
        const row = Math.floor(i / n), column = i % n;
        return <rect key={i} x={column * cellW} y={row * cellH}
          width={cellW + .2} height={cellH + .2} fill={velocityColor(value)}/>;
      })}
      {snapshot.receivers.map((point, i) => <circle key={"r" + i}
        cx={point.x * 320} cy={point.z * 210} r="1.6" fill="#fff" stroke="#4d5558" strokeWidth=".55"/>)}
      {snapshot.sources.map((point, i) => <g key={"s" + i} transform={"translate(" + point.x * 320 + " " + point.z * 210 + ")"}>
        <circle r="5" fill="#f2d37a" stroke="#59472a" strokeWidth="1"/>
        <path d="M-7 0H7 M0-7V7" stroke="#59472a" strokeWidth="1"/>
      </g>)}
      <rect x=".5" y=".5" width="319" height="209" fill="none" stroke="#454b4c" strokeOpacity=".25"/>
      <text x="5" y="225" fill="#77746c" fontSize="8">z = 0 · surface</text>
      <text x="315" y="225" fill="#77746c" fontSize="8" textAnchor="end">z = 1 · depth</text>
    </svg>
    <div className="siv-map-legend"><span><i className="siv-low"/> Lower velocity</span><span><i className="siv-high"/> Higher velocity</span></div>
  </figure>;
}

function GatherMap({ title, subtitle, data, snapshot, scale }: {
  title: string; subtitle: string; data: number[]; snapshot: SeismicSnapshot; scale: number;
}) {
  const width = 320, height = 180, nr = snapshot.receiverCount;
  const totalTimes = snapshot.times.length, rows = Math.min(150, totalTimes);
  const cellW = width / nr, cellH = height / rows;
  return <figure className="siv-gather-card">
    <figcaption><strong>{title}</strong><span>{subtitle}</span></figcaption>
    <svg viewBox={"0 0 " + width + " " + (height + 18)} role="img" aria-label={title + " shot gather"}>
      {Array.from({ length: rows }, (_, row) => {
        const timeIndex = Math.round(row * (totalTimes - 1) / Math.max(1, rows - 1));
        return Array.from({ length: nr }, (_, receiver) => {
          const value = data[timeIndex * nr + receiver] ?? 0;
          return <rect key={row + "-" + receiver} x={receiver * cellW} y={row * cellH}
            width={cellW + .2} height={cellH + .2} fill={amplitudeColor(value, scale)}/>;
        });
      })}
      <rect x=".5" y=".5" width="319" height="179" fill="none" stroke="#454b4c" strokeOpacity=".25"/>
      <text x="2" y="191" fill="#77746c" fontSize="8">0.00 s</text>
      <text x="318" y="191" fill="#77746c" fontSize="8" textAnchor="end">{snapshot.times[snapshot.times.length - 1].toFixed(3)} s</text>
    </svg>
    <div className="siv-gather-axes"><span>Receiver position →</span><span>Time increases downward</span></div>
  </figure>;
}

function MisfitHistory({ snapshot }: { snapshot: SeismicSnapshot }) {
  const history = snapshot.history, width = 640, height = 128;
  const max = Math.max(...history.map((p) => p.misfit), 1e-10);
  const min = Math.max(1e-10, Math.min(...history.map((p) => p.misfit)) * .7);
  const x = (i: number) => 14 + (history.length <= 1 ? 0 : i / (history.length - 1) * 612);
  const y = (v: number) => 103 - (Math.log10(Math.max(v, 1e-10)) - Math.log10(min))
    / Math.max(.1, Math.log10(max) - Math.log10(min)) * 82;
  return <section className="siv-panel">
    <div className="siv-panel-heading"><div><h3>Inversion convergence</h3><p>Normalized least-squares shot-gather misfit · logarithmic scale</p></div><span>Iteration {snapshot.iteration}/{snapshot.maxIterations}</span></div>
    <svg className="siv-history-chart" viewBox={"0 0 " + width + " " + height} role="img" aria-label="Inversion data misfit history">
      {[0, 1, 2, 3].map((i) => {
        const yy = 16 + i * 27;
        return <line key={i} x1="12" x2="628" y1={yy} y2={yy}/>;
      })}
      <polyline fill="none" stroke="#c3674b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
        points={history.map((point, i) => x(i) + "," + y(point.misfit)).join(" ")}/>
      {history.map((point, i) => <circle key={i} cx={x(i)} cy={y(point.misfit)} r="3" fill="#c3674b"/>)}
    </svg>
    <div className="siv-history-meta"><span>Initial: {fmt(snapshot.initialMisfit, 6)}</span><span>Current: {fmt(snapshot.misfit, 6)}</span></div>
  </section>;
}

export function SeismicInversionLab() {
  const [preset, setPreset] = useState<VelocityPreset>("layered-lens");
  const [shotIndex, setShotIndex] = useState(0);
  const sessionRef = useRef<SeismicInversionSession | null>(null);
  if (!sessionRef.current) sessionRef.current = new SeismicInversionSession(preset);
  const [snapshot, setSnapshot] = useState<SeismicSnapshot>(() => sessionRef.current!.snapshot(0));
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      const session = sessionRef.current!;
      session.step();
      const next = session.snapshot(shotIndex);
      setSnapshot(next);
      if (next.iteration >= next.maxIterations) setRunning(false);
    }, 24);
    return () => window.clearTimeout(timer);
  }, [running, snapshot.iteration, shotIndex]);

  const reset = (nextPreset: VelocityPreset = preset) => {
    setRunning(false);
    const session = new SeismicInversionSession(nextPreset);
    sessionRef.current = session;
    setPreset(nextPreset);
    setShotIndex(0);
    setSnapshot(session.snapshot(0));
  };
  const stepOnce = () => {
    setRunning(false);
    const session = sessionRef.current!;
    session.step();
    setSnapshot(session.snapshot(shotIndex));
  };
  const toggleRun = () => {
    if (running) { setRunning(false); return; }
    if (sessionRef.current!.iteration >= sessionRef.current!.config.maxIterations) reset();
    setRunning(true);
  };
  const selectShot = (value: number) => {
    setShotIndex(value);
    setSnapshot(sessionRef.current!.snapshot(value));
  };

  const progress = snapshot.iteration / snapshot.maxIterations;
  const residualScale = percentileScale(snapshot.residualGather);
  const isComplete = snapshot.iteration >= snapshot.maxIterations;

  return <div className="siv-shell">
    <header className="siv-intro">
      <div><span className="siv-eyebrow">LIVE GEOPHYSICAL COMPUTATION · 2D ACOUSTIC FWI</span>
        <h2>Recover a subsurface velocity model from seismic shot gathers</h2>
        <p>Generate synthetic multi-shot seismic records in a heterogeneous acoustic medium. Then use a discrete adjoint-state gradient to update the squared-velocity model and reduce the mismatch between observed and predicted gathers.</p>
        <div className="siv-equation">
          <strong>pₜₜ + 2σ(x,z)pₜ − c(x,z)²∇²p = s(x,z,t)</strong>
          <span>Constant density · variable acoustic velocity · explicit finite differences · quadratic sponge boundary</span>
        </div>
      </div>
      <span className="siv-live-tag"><Activity size={13}/> Forward + inverse solver</span>
    </header>

    <div className="siv-metrics">
      <Metric label="Normalized data misfit" value={fmt(snapshot.misfit, 6)} hint="multi-shot least squares"/>
      <Metric label="Misfit reduction" value={snapshot.reductionPercent.toFixed(1) + "%"} hint="relative to initial model"/>
      <Metric label="Gradient RMS" value={fmt(snapshot.gradientRms, 6)} hint="adjoint gradient · q = c²"/>
      <Metric label="Accepted step" value={snapshot.acceptedStep.toFixed(4)} hint={"iteration " + snapshot.iteration}/>
    </div>

    <section className="siv-panel">
      <div className="siv-panel-heading"><div><h3>Subsurface velocity models</h3><p>Compare the synthetic truth, smooth starting model and current inversion result. Source crosses and receiver dots show the acquisition geometry.</p></div><span>{snapshot.gridSize} × {snapshot.gridSize} grid</span></div>
      <div className="siv-model-grid">
        <VelocityMap title="Synthetic true model" subtitle="used only to generate benchmark data" values={snapshot.trueVelocity} snapshot={snapshot}/>
        <VelocityMap title="Initial velocity" subtitle="smooth vertical-gradient starting model" values={snapshot.initialVelocity} snapshot={snapshot}/>
        <VelocityMap title="Recovered velocity" subtitle="current adjoint inversion estimate" values={snapshot.currentVelocity} snapshot={snapshot}/>
      </div>
      <p className="siv-note">Velocity is expressed in normalized model units per second. The synthetic truth is displayed for educational validation; it would be unknown in a real field inversion.</p>
    </section>

    <section className="siv-panel">
      <div className="siv-panel-heading">
        <div><h3>Multi-shot acquisition and shot gathers</h3><p>Each source generates a separate receiver-time record. Compare the target data, current forward prediction and their residual for the selected shot.</p></div>
        <label className="siv-shot-select">Shot
          <select value={shotIndex} onChange={(e) => selectShot(Number(e.target.value))}>
            {Array.from({ length: snapshot.sourceCount }, (_, i) => <option key={i} value={i}>Shot {i + 1}</option>)}
          </select>
        </label>
      </div>
      <div className="siv-gather-grid">
        <GatherMap title="Observed synthetic data" subtitle="generated from the true velocity" data={snapshot.targetGather} snapshot={snapshot} scale={snapshot.gatherScale}/>
        <GatherMap title="Predicted data" subtitle="current recovered velocity model" data={snapshot.predictedGather} snapshot={snapshot} scale={snapshot.gatherScale}/>
        <GatherMap title="Data residual" subtitle="predicted − observed" data={snapshot.residualGather} snapshot={snapshot} scale={residualScale}/>
      </div>
      <div className="siv-acquisition"><RadioTower size={14}/><span>{snapshot.sourceCount} shot locations</span><span>·</span><span>{snapshot.receiverCount} surface receivers per shot</span><span>·</span><span>t = 0–{snapshot.times[snapshot.times.length - 1].toFixed(3)} s</span></div>
    </section>

    <MisfitHistory snapshot={snapshot}/>

    <section className="siv-controls">
      <label><span>Velocity model</span>
        <select value={preset} onChange={(e) => reset(e.target.value as VelocityPreset)}>
          <option value="layered-lens">Layered model + low-velocity lens</option>
          <option value="dipping-block">Dipping interface + high-velocity block</option>
        </select>
      </label>
      <div className="siv-control-note"><strong>Inversion parameter</strong><span>Squared velocity q = c² · bounded update · backtracking line search</span></div>
    </section>

    <div className="siv-actions">
      <button type="button" className="siv-button siv-primary" onClick={toggleRun}>
        {running ? <><Pause size={15}/> Pause inversion</> : <><Play size={15}/> {isComplete ? "Run again" : "Run inversion"}</>}
      </button>
      <button type="button" className="siv-button" onClick={stepOnce} disabled={running || isComplete}><StepForward size={14}/> Step 1</button>
      <button type="button" className="siv-button" onClick={() => reset()}><RotateCcw size={14}/> Reset experiment</button>
      <div className="siv-progress"><span>{snapshot.iteration}/{snapshot.maxIterations} iterations</span><i><b style={{ width: progress * 100 + "%" }}/></i></div>
    </div>

    <div className="siv-method">
      <strong>Numerical method and limitations</strong>
      <p>The forward solver uses a second-order time update and a five-point spatial Laplacian for the constant-density acoustic equation. The inversion computes a discrete adjoint gradient with respect to q = c², applies a lightly smoothed gradient, constrains velocity to a preset range and accepts updates only when the multi-shot data misfit decreases.</p>
      <p>This is a compact synthetic teaching experiment, not production full-waveform inversion. It assumes known source wavelets, constant density, isotropic acoustic propagation, a fixed acquisition geometry and a quadratic sponge layer (not a PML). It does not include elastic mode conversion, anisotropy, free-surface multiples, unknown source estimation, field noise or survey geometry from a real seismic project.</p>
    </div>
  </div>;
}
