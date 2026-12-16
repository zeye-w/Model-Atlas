"use client";

import { LocalizedContent } from "@/lib/localized-content";

import { useMemo, useState } from "react";
import { Download, FlaskConical, RotateCcw } from "lucide-react";
import {
  evaluateSvm,
  makeDataset,
  predictSvm,
  serializeExperiment,
  splitDataset,
  trainSvm,
  type DatasetKind,
  type KernelType,
  type SvmModel,
  type SvmSample,
} from "@/lib/rbf-svm";

const DATASETS: { value: DatasetKind; label: string; note: string }[] = [
  { value: "linear", label: "Linearly separable", note: "A maximum-margin baseline." },
  { value: "xor", label: "XOR quadrants", note: "A nonlinear pattern that a straight line cannot separate." },
  { value: "two-moons", label: "Two moons", note: "Two interleaving curved classes." },
  { value: "circles", label: "Concentric circles", note: "An inner class surrounded by an outer class." },
];

const DEFAULTS = { dataset: "two-moons" as DatasetKind, kernel: "rbf" as KernelType, C: 2, gamma: 2, noise: 0.1, count: 120, seed: 42 };
const LIMIT = 1.5;
const SIZE = 360;
const GRID = 42;

export function RbfSvmLab() {
  const [dataset, setDataset] = useState<DatasetKind>(DEFAULTS.dataset);
  const [kernel, setKernel] = useState<KernelType>(DEFAULTS.kernel);
  const [C, setC] = useState(DEFAULTS.C);
  const [gamma, setGamma] = useState(DEFAULTS.gamma);
  const [noise, setNoise] = useState(DEFAULTS.noise);
  const [count, setCount] = useState(DEFAULTS.count);
  const [seed, setSeed] = useState(DEFAULTS.seed);
  const [tab, setTab] = useState<"experiment" | "theory">("experiment");
  const [refresh, setRefresh] = useState(0);

  const samples = useMemo(() => makeDataset(dataset, count, noise, seed), [dataset, count, noise, seed]);
  const split = useMemo(() => splitDataset(samples, seed), [samples, seed]);
  const rbfModel = useMemo(() => trainSvm(split.train, { kernel: "rbf", C, gamma }), [split, C, gamma, refresh]);
  const linearModel = useMemo(() => trainSvm(split.train, { kernel: "linear", C, gamma }), [split, C, refresh]);
  const model = kernel === "rbf" ? rbfModel : linearModel;
  const metrics = useMemo(() => evaluateSvm(model, split.test), [model, split.test]);
  const rbfMetrics = useMemo(() => evaluateSvm(rbfModel, split.test), [rbfModel, split.test]);
  const linearMetrics = useMemo(() => evaluateSvm(linearModel, split.test), [linearModel, split.test]);
  const supportIds = useMemo(() => new Set(model.supportVectorIndices.map((index) => model.samples[index].id)), [model]);

  const reset = () => {
    setDataset(DEFAULTS.dataset);
    setKernel(DEFAULTS.kernel);
    setC(DEFAULTS.C);
    setGamma(DEFAULTS.gamma);
    setNoise(DEFAULTS.noise);
    setCount(DEFAULTS.count);
    setSeed(DEFAULTS.seed);
    setRefresh((value) => value + 1);
  };

  const exportJson = () => {
    const content = serializeExperiment(model, split.test, { dataset, noise, seed, sampleCount: samples.length });
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "model-atlas-rbf-svm-experiment.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const currentDataset = DATASETS.find((item) => item.value === dataset)!;

  return <LocalizedContent><div className="rbf-lab">
    <div className="rbf-tabs" role="tablist" aria-label="RBF-SVM laboratory sections">
      <button type="button" role="tab" aria-selected={tab === "experiment"} className={tab === "experiment" ? "active" : ""} onClick={() => setTab("experiment")}>Experiment</button>
      <button type="button" role="tab" aria-selected={tab === "theory"} className={tab === "theory" ? "active" : ""} onClick={() => setTab("theory")}>Theory & mathematics</button>
      <span className="rbf-tabs-note">Browser-side SMO · deterministic data</span>
    </div>

    {tab === "experiment" ? <>
      <div className="rbf-workspace">
        <div className="rbf-main-column">
          <section className="rbf-panel">
            <div className="rbf-panel-heading">
              <div><span className="rbf-eyebrow">DECISION SPACE</span><h2>Where does the classifier draw the line?</h2><p>{currentDataset.note} The coloured field is computed from the trained decision function.</p></div>
              <span className="rbf-status"><i/> {model.converged ? "SMO converged" : "Iteration limit reached"}</span>
            </div>
            <DecisionMap model={model} train={split.train} test={split.test} supportIds={supportIds}/>
            <div className="rbf-legend">
              <span><i className="rbf-legend-a"/> Class −1</span><span><i className="rbf-legend-b"/> Class +1</span>
              <span><i className="rbf-legend-sv"/> Support vector</span><span><i className="rbf-legend-test"/> Test sample</span>
              <span><i className="rbf-legend-margin"/> Margin ±1</span>
            </div>
            <div className="rbf-metrics">
              <Metric label="Test accuracy" value={(metrics.accuracy * 100).toFixed(1) + "%"}/>
              <Metric label="Precision (+1)" value={metrics.precision.toFixed(3)}/>
              <Metric label="Recall (+1)" value={metrics.recall.toFixed(3)}/>
              <Metric label="F1 (+1)" value={metrics.f1.toFixed(3)}/>
            </div>
            <div className="rbf-confusion">
              <div><strong>Confusion matrix</strong><span>Rows = actual · columns = predicted</span></div>
              <table><thead><tr><th></th><th>Pred −1</th><th>Pred +1</th></tr></thead><tbody>
                <tr><th>Actual −1</th><td>{metrics.confusionMatrix[0][0]}</td><td>{metrics.confusionMatrix[0][1]}</td></tr>
                <tr><th>Actual +1</th><td>{metrics.confusionMatrix[1][0]}</td><td>{metrics.confusionMatrix[1][1]}</td></tr>
              </tbody></table>
            </div>
          </section>

          <section className="rbf-panel">
            <div className="rbf-panel-heading"><div><span className="rbf-eyebrow">MODEL COMPARISON</span><h2>Linear kernel vs RBF kernel</h2><p>Both models use exactly the same training and held-out test samples.</p></div></div>
            <div className="rbf-comparison">
              <ComparisonCard title="Linear SVM" metric={linearMetrics} supportCount={linearModel.supportVectorIndices.length} detail="K(x,z) = x · z"/>
              <ComparisonCard title="RBF-SVM" metric={rbfMetrics} supportCount={rbfModel.supportVectorIndices.length} detail="K(x,z) = exp(−γ‖x−z‖²)"/>
            </div>
          </section>
        </div>

        <aside className="rbf-side-column">
          <section className="rbf-panel">
            <div className="rbf-panel-heading"><div><span className="rbf-eyebrow">EXPERIMENT CONTROLS</span><h2>Change the problem</h2><p>Changing a parameter recomputes both classifiers from the same training split.</p></div></div>
            <label className="rbf-field">Dataset
              <select value={dataset} onChange={(event) => setDataset(event.target.value as DatasetKind)}>
                {DATASETS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <div className="rbf-field"><span>Decision map kernel</span><div className="rbf-segmented">
              <button type="button" aria-pressed={kernel === "rbf"} onClick={() => setKernel("rbf")}>RBF</button>
              <button type="button" aria-pressed={kernel === "linear"} onClick={() => setKernel("linear")}>Linear</button>
            </div></div>
            <RangeField label="C · margin penalty" value={C} min={0.1} max={10} step={0.1} onChange={setC} format={(value) => value.toFixed(1)}/>
            <RangeField label="Gamma · RBF width" value={gamma} min={0.1} max={8} step={0.1} onChange={setGamma} format={(value) => value.toFixed(1)}/>
            <RangeField label="Noise" value={noise} min={0} max={0.35} step={0.01} onChange={setNoise} format={(value) => value.toFixed(2)}/>
            <label className="rbf-field">Sample count
              <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
                {[80, 120, 160, 200].map((value) => <option key={value} value={value}>{value} samples</option>)}
              </select>
            </label>
            <label className="rbf-field">Random seed
              <input type="number" min="0" max="999999" value={seed} onChange={(event) => setSeed(Math.max(0, Math.min(999999, Number(event.target.value) || 0)))}/>
            </label>
            <div className="rbf-control-actions">
              <button type="button" className="rbf-button-primary" onClick={() => setRefresh((value) => value + 1)}><FlaskConical size={15}/> Retrain</button>
              <button type="button" className="rbf-button-secondary" onClick={reset}><RotateCcw size={15}/> Reset</button>
              <button type="button" className="rbf-button-secondary rbf-export" onClick={exportJson}><Download size={15}/> Export JSON</button>
            </div>
            <div className="rbf-training-meta">
              <span>Training samples <strong>{split.train.length}</strong></span>
              <span>Independent test samples <strong>{split.test.length}</strong></span>
              <span>Support vectors <strong>{model.supportVectorIndices.length}</strong></span>
              <span>SMO iterations <strong>{model.iterations.toLocaleString()}</strong></span>
            </div>
          </section>
          <section className="rbf-panel rbf-explain">
            <span className="rbf-eyebrow">READ THE BOUNDARY</span>
            <h2>What to try</h2>
            <ol>
              <li>Choose <strong>XOR quadrants</strong>. A linear kernel cannot separate the four regions.</li>
              <li>Switch to <strong>RBF</strong>. The nonlinear boundary should wrap around the classes.</li>
              <li>Increase <strong>Gamma</strong> to make each support vector more local.</li>
              <li>Increase <strong>C</strong> to penalise training errors more strongly.</li>
            </ol>
            <p>Training uses only the training split. The test split is used only for the metrics shown here.</p>
          </section>
        </aside>
      </div>
    </> : <Theory/>}
  </div></LocalizedContent>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <LocalizedContent><div className="rbf-metric"><strong>{value}</strong><span>{label}</span></div></LocalizedContent>;
}

function RangeField({ label, value, min, max, step, onChange, format }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void; format: (value: number) => string;
}) {
  return <LocalizedContent><label className="rbf-range">
    <span>{label}<output>{format(value)}</output></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))}/>
  </label></LocalizedContent>;
}

function ComparisonCard({ title, metric, supportCount, detail }: {
  title: string; metric: ReturnType<typeof evaluateSvm>; supportCount: number; detail: string;
}) {
  return <LocalizedContent><div className="rbf-comparison-card">
    <div><h3>{title}</h3><span>{detail}</span></div>
    <strong>{(metric.accuracy * 100).toFixed(1)}%</strong>
    <small>Held-out accuracy</small>
    <div className="rbf-comparison-footer"><span>F1 {metric.f1.toFixed(3)}</span><span>{supportCount} support vectors</span></div>
  </div></LocalizedContent>;
}

function DecisionMap({ model, train, test, supportIds }: {
  model: SvmModel; train: SvmSample[]; test: SvmSample[]; supportIds: Set<number>;
}) {
  const plot = useMemo(() => {
    const values = Array.from({ length: GRID }, (_, row) => Array.from({ length: GRID }, (_, column) => {
      const x = -LIMIT + (column / (GRID - 1)) * LIMIT * 2;
      const y = LIMIT - (row / (GRID - 1)) * LIMIT * 2;
      return decisionAt(model, x, y);
    }));
    const cells: { x: number; y: number; positive: boolean; opacity: number }[] = [];
    for (let row = 0; row < GRID - 1; row++) for (let column = 0; column < GRID - 1; column++) {
      const score = (values[row][column] + values[row][column + 1] + values[row + 1][column] + values[row + 1][column + 1]) / 4;
      cells.push({ x: column, y: row, positive: score >= 0, opacity: 0.06 + 0.12 * Math.min(1, Math.abs(score)) });
    }
    return {
      cells,
      boundary: contourPath(values, 0),
      marginPositive: contourPath(values, 1),
      marginNegative: contourPath(values, -1),
    };
  }, [model]);

  const px = (value: number) => ((value + LIMIT) / (2 * LIMIT)) * SIZE;
  const py = (value: number) => ((LIMIT - value) / (2 * LIMIT)) * SIZE;
  const cellSize = SIZE / (GRID - 1);

  return <LocalizedContent><div className="rbf-map-wrap">
    <svg className="rbf-map" viewBox={"0 0 " + SIZE + " " + SIZE} role="img" aria-label="SVM decision regions, margin contours, training samples, test samples and support vectors">
      <rect width={SIZE} height={SIZE} fill="#fbfaf7"/>
      {plot.cells.map((cell, index) => <rect key={index} x={cell.x * cellSize} y={cell.y * cellSize} width={cellSize + 0.5} height={cellSize + 0.5}
        fill={cell.positive ? "#bd6d4c" : "#6d8294"} fillOpacity={cell.opacity}/>)}
      <line x1={SIZE / 2} x2={SIZE / 2} y1="0" y2={SIZE} stroke="#d8d3c7" strokeWidth="1"/>
      <line y1={SIZE / 2} y2={SIZE / 2} x1="0" x2={SIZE} stroke="#d8d3c7" strokeWidth="1"/>
      <path d={plot.marginPositive} fill="none" stroke="#bd6d4c" strokeWidth="1.2" strokeDasharray="4 5" opacity=".75"/>
      <path d={plot.marginNegative} fill="none" stroke="#6d8294" strokeWidth="1.2" strokeDasharray="4 5" opacity=".75"/>
      <path d={plot.boundary} fill="none" stroke="#282725" strokeWidth="2.4" strokeLinejoin="round"/>
      {train.map((sample) => <g key={"train-" + sample.id}>
        {supportIds.has(sample.id) && <circle cx={px(sample.x[0])} cy={py(sample.x[1])} r="7.2" fill="none" stroke="#bd6d4c" strokeWidth="1.7"/>}
        <circle cx={px(sample.x[0])} cy={py(sample.x[1])} r="3.8" fill={sample.y > 0 ? "#bd6d4c" : "#61798d"} stroke="#fff" strokeWidth="1"/>
      </g>)}
      {test.map((sample) => <g key={"test-" + sample.id}>
        <circle cx={px(sample.x[0])} cy={py(sample.x[1])} r="3.4" fill={sample.y > 0 ? "#bd6d4c" : "#61798d"} fillOpacity=".42" stroke="#fff" strokeWidth="1"/>
        {predictSvm(model, sample.x) !== sample.y && <circle cx={px(sample.x[0])} cy={py(sample.x[1])} r="7" fill="none" stroke="#b84639" strokeWidth="1.8"/>}
      </g>)}
      <text x="10" y="18" className="rbf-axis-label">+1 region</text>
      <text x="10" y={SIZE - 10} className="rbf-axis-label">−1 region</text>
    </svg>
    <div className="rbf-axis-foot"><span>−1.5</span><span>Feature x₁</span><span>+1.5</span></div>
  </div></LocalizedContent>;
}

function decisionAt(model: SvmModel, x: number, y: number) {
  return model.bias + model.supportVectorIndices.reduce((sum, index) => {
    const sample = model.samples[index];
    const dx = sample.x[0] - x;
    const dy = sample.x[1] - y;
    const kernel = model.kernel === "linear" ? sample.x[0] * x + sample.x[1] * y : Math.exp(-model.gamma * (dx * dx + dy * dy));
    return sum + model.alphas[index] * sample.y * kernel;
  }, 0);
}

function contourPath(values: number[][], level: number) {
  const commands: string[] = [];
  const edgePairs = [[0, 1], [1, 2], [2, 3], [3, 0]];
  for (let row = 0; row < values.length - 1; row++) {
    for (let column = 0; column < values.length - 1; column++) {
      const corners = [
        { x: column, y: row, value: values[row][column] },
        { x: column + 1, y: row, value: values[row][column + 1] },
        { x: column + 1, y: row + 1, value: values[row + 1][column + 1] },
        { x: column, y: row + 1, value: values[row + 1][column] },
      ];
      const crossings: { x: number; y: number }[] = [];
      for (const [a, b] of edgePairs) {
        const left = corners[a], right = corners[b];
        if ((left.value < level) === (right.value < level)) continue;
        const denominator = right.value - left.value;
        const ratio = Math.abs(denominator) < 1e-12 ? 0.5 : (level - left.value) / denominator;
        crossings.push({ x: left.x + ratio * (right.x - left.x), y: left.y + ratio * (right.y - left.y) });
      }
      const toX = (value: number) => (value / (GRID - 1)) * SIZE;
      const toY = (value: number) => (value / (GRID - 1)) * SIZE;
      if (crossings.length === 2) {
        commands.push("M " + toX(crossings[0].x) + " " + toY(crossings[0].y) + " L " + toX(crossings[1].x) + " " + toY(crossings[1].y));
      } else if (crossings.length === 4) {
        commands.push("M " + toX(crossings[0].x) + " " + toY(crossings[0].y) + " L " + toX(crossings[1].x) + " " + toY(crossings[1].y));
        commands.push("M " + toX(crossings[2].x) + " " + toY(crossings[2].y) + " L " + toX(crossings[3].x) + " " + toY(crossings[3].y));
      }
    }
  }
  return commands.join(" ");
}

function Theory() {
  const sections = [
    { title: "1. Gaussian radial basis kernel", term: "Kernel trick · RBF kernel", formula: "K(x, z) = exp(−γ ||x − z||²)", body: "The kernel evaluates similarity without explicitly constructing a high-dimensional feature vector. Nearby points have values near one; distant points approach zero. Gamma controls how quickly similarity decays with distance." },
    { title: "2. Soft-margin C-SVC objective", term: "Dual optimization · Lagrange multipliers", formula: "max  Σᵢ αᵢ − ½ ΣᵢΣⱼ αᵢαⱼ yᵢyⱼ K(xᵢ, xⱼ)", body: "The constraints are 0 ≤ αᵢ ≤ C and Σᵢ αᵢyᵢ = 0. C penalises margin violations: larger C prioritises fewer training errors, while smaller C allows a wider, softer margin." },
    { title: "3. Decision function", term: "Support vectors · Signed margin", formula: "f(x) = Σᵢ αᵢ yᵢ K(xᵢ, x) + b", body: "Only samples with non-zero alpha contribute to the final decision function. These are the support vectors. The sign of f(x) selects the class; the level sets f(x) = 0 and f(x) = ±1 show the boundary and margin." },
    { title: "4. Sequential Minimal Optimization", term: "SMO · Pairwise coordinate optimization", formula: "αⱼ ← clip[ αⱼ − yⱼ(Eᵢ − Eⱼ)/η, L, H ]", body: "SMO optimises two Lagrange multipliers at a time. The pair update preserves the equality constraint, clips the second multiplier to its feasible interval, derives the first from the equality constraint, then updates the bias." },
  ];

  return <LocalizedContent><div className="rbf-theory">
    <div className="rbf-theory-intro"><span className="rbf-eyebrow">THE MATHEMATICS</span><h2>From similarity to a nonlinear decision boundary.</h2><p>RBF-SVM is a kernel support vector classifier. Its geometry is controlled by the kernel and its regularisation by the soft-margin penalty.</p></div>
    <div className="rbf-theory-grid">
      {sections.map((section) => <article className="rbf-theory-card" key={section.title}>
        <span>{section.term}</span><h3>{section.title}</h3><div className="rbf-formula">{section.formula}</div><p>{section.body}</p>
      </article>)}
    </div>
    <div className="rbf-theory-note"><strong>Parameter intuition</strong><p><b>C</b> controls the cost of violations. <b>Gamma</b> controls the spatial reach of each RBF similarity. A high gamma can produce very local, wiggly boundaries; a low gamma produces smoother, broader regions. Neither parameter has a universally optimal value — use held-out validation data to tune them.</p></div>
  </div></LocalizedContent>;
}
