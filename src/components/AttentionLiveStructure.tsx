"use client";

import { LocalizedContent } from "@/lib/localized-content";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  attention,
  D_K,
  headWeights,
  heads,
  phases,
  tokenize,
  type HeadId,
} from "@/lib/attention";

function Vector({ label, values }: { label: string; values: number[] }) {
  return <LocalizedContent><div className="alv-vector">
    <span>{label}</span>
    <div>{values.map((value, index) => <i key={index} style={{ height: Math.max(3, Math.abs(value) * 42) + "px" }}>
      <small>{value.toFixed(2)}</small>
    </i>)}</div>
  </div></LocalizedContent>;
}

function TokenArcs({ tokens, weights, query, onSelect }: {
  tokens: string[];
  weights: number[];
  query: number;
  onSelect: (index: number) => void;
}) {
  const width = 700;
  const step = width / tokens.length;
  const cx = (index: number) => step * (index + 0.5);
  const base = 112;
  return <LocalizedContent><div className="alv-arcs">
    <svg viewBox="0 0 700 130" aria-hidden="true">
      {weights.map((weight, index) => {
        if (weight < 0.005) return null;
        if (index === query) return <circle key={index} cx={cx(index)} cy={base - 13} r={9 + weight * 7}
          fill="none" stroke="#c96442" strokeWidth={1 + weight * 6} strokeOpacity={0.3 + weight * 0.6}/>;
        const from = cx(query), to = cx(index);
        const height = Math.min(102, 18 + Math.abs(to - from) * 0.44);
        return <path key={index}
          d={"M " + from + " " + base + " C " + from + " " + (base - height) + " " + to + " " + (base - height) + " " + to + " " + base}
          fill="none" stroke="#c96442" strokeWidth={1 + weight * 9}
          strokeOpacity={0.18 + weight * 0.76} strokeLinecap="round"/>;
      })}
    </svg>
    <div className="alv-tokens" style={{ gridTemplateColumns: "repeat(" + tokens.length + ", minmax(0, 1fr))" }}>
      {tokens.map((token, index) => <button key={index} type="button" aria-pressed={index === query}
        className={index === query ? "is-query" : ""} onClick={() => onSelect(index)}>
        <span translate="no">{token}</span><small>{weights[index].toFixed(2)}</small>
      </button>)}
    </div>
  </div></LocalizedContent>;
}

function AttentionMatrix({ tokens, scores, weights, selectedQuery }: {
  tokens: string[];
  scores: number[][];
  weights: number[][];
  selectedQuery: number;
}) {
  return <LocalizedContent><div className="alv-matrix-wrap"><table className="alv-matrix">
    <thead><tr><th>Q / K</th>{tokens.map((token, index) => <th key={index}>{index + 1}<small translate="no">{token}</small></th>)}</tr></thead>
    <tbody>{weights.map((row, i) => <tr key={i} className={i === selectedQuery ? "is-query" : ""}>
      <th>{i + 1}<small translate="no">{tokens[i]}</small></th>
      {row.map((weight, j) => {
        const masked = !Number.isFinite(scores[i][j]);
        const alpha = Math.min(0.68, 0.07 + weight * 0.62);
        return <td key={j} className={masked ? "is-masked" : ""}
          style={masked ? undefined : { background: "rgba(201,100,66," + alpha + ")" }}>
          {masked ? "—" : weight.toFixed(2)}
        </td>;
      })}
    </tr>)}</tbody>
  </table></div></LocalizedContent>;
}

function ScoreRows({ tokens, raw, scores, weights, query }: {
  tokens: string[];
  raw: number[][];
  scores: number[][];
  weights: number[][];
  query: number;
}) {
  return <LocalizedContent><div className="alv-score-list">
    {tokens.map((token, index) => <div key={index}>
      <span><span translate="no">{token}</span> · {index + 1}</span>
      <strong>{Number.isFinite(scores[query][index]) ? scores[query][index].toFixed(3) : "Masked"}</strong>
      <small>{Number.isFinite(scores[query][index]) ? "raw " + raw[query][index].toFixed(3) + " · A " + weights[query][index].toFixed(3) : "causal mask"}</small>
    </div>)}
  </div></LocalizedContent>;
}

export function AttentionLiveStructure() {
  const [sentence, setSentence] = useState("the cat sat on the mat");
  const [head, setHead] = useState<HeadId>("previous-token");
  const [seed, setSeed] = useState(7);
  const [causal, setCausal] = useState(true);
  const [scale, setScale] = useState(true);
  const [query, setQuery] = useState(2);
  const [phase, setPhase] = useState(0);

  const tokens = useMemo(() => {
    const parsed = tokenize(sentence);
    return parsed.length ? parsed : ["attention"];
  }, [sentence]);
  const selectedQuery = Math.min(query, tokens.length - 1);
  const trace = useMemo(
    () => attention(tokens, headWeights(head, seed), { causal, scale }),
    [tokens, head, seed, causal, scale],
  );
  const current = phases[phase];
  const q = trace.Q[selectedQuery], k = trace.K[selectedQuery], v = trace.V[selectedQuery];
  const output = trace.O[selectedQuery];

  return <LocalizedContent><div className="alv-shell">
    <header className="alv-intro">
      <div>
        <span className="alv-eyebrow">LIVE COMPUTATION · TRANSFORMER ATTENTION</span>
        <h3>Inspect a real attention matrix</h3>
        <p>Change the sentence, query token, head and mask. Every score, softmax weight and output vector is recomputed from the attention equations.</p>
      </div>
      <span className="alv-live-tag"><i/> Computed values</span>
    </header>

    <section className="alv-stage">
      <div className="alv-stage-head">
        <div><span>STEP {phase + 1} / {phases.length}</span><h4>{current.title}</h4></div>
        <span>{tokens.length} tokens · dₖ = {D_K}</span>
      </div>
      <div className="alv-phases">
        {phases.map((item, index) => <button key={item.id} type="button"
          className={index === phase ? "is-current" : index < phase ? "is-complete" : ""}
          aria-current={index === phase ? "step" : undefined} onClick={() => setPhase(index)}>
          <span>0{index + 1}</span><small>{item.title}</small>
        </button>)}
      </div>
      <TokenArcs tokens={tokens} weights={trace.A[selectedQuery]} query={selectedQuery} onSelect={setQuery}/>
      <div className="alv-query-label">Query token · <strong translate="no">{tokens[selectedQuery]}</strong> · position {selectedQuery + 1}</div>

      {phase === 0 && <div className="alv-vector-grid">
        <Vector label="Token + position embedding X" values={trace.X[selectedQuery]}/>
      </div>}
      {phase === 1 && <div className="alv-vector-grid">
        <Vector label="Query Q" values={q}/><Vector label="Key K" values={k}/><Vector label="Value V" values={v}/>
      </div>}
      {phase === 2 && <ScoreRows tokens={tokens} raw={trace.raw} scores={trace.scores} weights={trace.A} query={selectedQuery}/>}
      {phase === 3 && <AttentionMatrix tokens={tokens} scores={trace.scores} weights={trace.A} selectedQuery={selectedQuery}/>}
      {phase === 4 && <div className="alv-vector-grid">
        <Vector label="Weighted output O = A · V" values={output}/>
        <div className="alv-similarity"><h4>Output similarity to value vectors</h4>
          {trace.similarity[selectedQuery].map((value, index) => <div key={index}>
            <span translate="no">{tokens[index]}</span><i><b style={{ width: Math.max(0, value) * 100 + "%" }}/></i><strong>{value.toFixed(2)}</strong>
          </div>)}
        </div>
      </div>}
      {phase !== 3 && <div className="alv-matrix-preview">
        <div><h4>Attention weights A</h4><p>Rows are queries; columns are keys. Masked future positions have zero weight.</p></div>
        <AttentionMatrix tokens={tokens} scores={trace.scores} weights={trace.A} selectedQuery={selectedQuery}/>
      </div>}
    </section>

    <section className="alv-controls">
      <div className="alv-control alv-sentence">
        <label htmlFor="alv-sentence">Input sentence</label>
        <input id="alv-sentence" value={sentence} maxLength={120} onChange={(event) => { setSentence(event.target.value); setQuery(0); setPhase(0); }}/>
        <small>Up to 10 tokens · punctuation is removed by the tokenizer</small>
      </div>
      <div className="alv-control">
        <label htmlFor="alv-head">Attention head</label>
        <select id="alv-head" value={head} onChange={(event) => { setHead(event.target.value as HeadId); setPhase(0); }}>
          {(Object.keys(heads) as HeadId[]).map((id) => <option key={id} value={id}>{heads[id].name}</option>)}
        </select>
        <small>{head === "random" ? "Seeded random projections, not trained." : "Hand-constructed weights to demonstrate a specific attention pattern."}</small>
      </div>
      {head === "random" && <div className="alv-control">
        <label htmlFor="alv-seed">Random seed</label>
        <input id="alv-seed" type="number" min="0" max="9999" value={seed} onChange={(event) => setSeed(Math.max(0, Math.min(9999, Number(event.target.value) || 0)))}/>
      </div>}
      <label className="alv-toggle"><input type="checkbox" checked={causal} onChange={(event) => { setCausal(event.target.checked); setPhase(0); }}/> Causal mask</label>
      <label className="alv-toggle"><input type="checkbox" checked={scale} onChange={(event) => { setScale(event.target.checked); setPhase(0); }}/> Scale by 1 / √dₖ</label>
    </section>

    <footer className="alv-footer">
      <span>{heads[head].description}</span>
      <Link href="/lab/attention" className="text-link">Open full Attention laboratory <ArrowRight size={14}/></Link>
    </footer>
    <p className="alv-disclaimer">These matrices are real forward-pass calculations, not learned attention weights. The previous-token and same-word heads are constructed by hand; the random head is seeded. A full trained Transformer learns its projections from data and includes multi-head attention, residual paths, normalization and feed-forward blocks.</p>
  </div></LocalizedContent>;
}
