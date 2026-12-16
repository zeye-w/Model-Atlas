"use client";

import { LocalizedContent, translateLabText } from "@/lib/localized-content";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { CSSProperties, ReactNode } from "react";
import { getModelStructureSpec } from "@/lib/model-structure";

type Props = {
  slug: string;
  name: string;
  color: string;
  architecture: string[];
  compact?: boolean;
};

type Point = { x: number; y: number };

const P = {
  ink: "#5e625d", muted: "#a9a69e", line: "#d9d5cc", terracotta: "#c96442",
  sage: "#718b68", blue: "#6f879b", gold: "#c39a5a", paper: "#fbfaf7",
};

function Flow({ d, delay = 0, color = P.terracotta }: { d: string; delay?: number; color?: string }) {
  return <LocalizedContent><g>
    <path d={d} fill="none" stroke={P.line} strokeWidth="1.35" strokeLinecap="round"/>
    <path d={d} pathLength="100" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round"
      strokeDasharray="7 105" className="msv-flow" style={{ animationDelay: delay + "s" }}/>
  </g></LocalizedContent>;
}

function Dot({ x, y, r = 6, color = P.blue, ring = false }: { x: number; y: number; r?: number; color?: string; ring?: boolean }) {
  return <LocalizedContent><g className="msv-dot">
    {ring && <circle cx={x} cy={y} r={r + 7} fill="none" stroke={color} strokeOpacity=".34" strokeWidth="1.2" className="msv-ring"/>}
    <circle cx={x} cy={y} r={r} fill={color} fillOpacity=".9" stroke="#fff" strokeWidth="1.2"/>
  </g></LocalizedContent>;
}

function Box({ x, y, w = 112, h = 48, title, subtitle, color = P.blue }: {
  x: number; y: number; w?: number; h?: number; title: string; subtitle?: string; color?: string;
}) {
  return <LocalizedContent><g className="msv-box">
    <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="9" fill="#fff" stroke={P.line} strokeWidth="1.1"/>
    <rect x={x - w / 2 + 1} y={y - h / 2 + 1} width="3" height={h - 2} rx="1.5" fill={color} opacity=".8"/>
    <text x={x} y={subtitle ? y - 2 : y + 4} textAnchor="middle" className="msv-node-label">{title}</text>
    {subtitle && <text x={x} y={y + 14} textAnchor="middle" className="msv-node-sub">{subtitle}</text>}
  </g></LocalizedContent>;
}

function Label({ x, y, children, anchor = "middle" }: {
  x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end";
}) {
  return <LocalizedContent><text x={x} y={y} textAnchor={anchor} className="msv-label">{children}</text></LocalizedContent>;
}

function NetworkGraphic({ pinn = false }: { pinn?: boolean }) {
  const layers = pinn ? [2, 4, 4, 1] : [3, 5, 4, 2];
  const xs = [70, 250, 440, 610];
  const positions: Point[][] = layers.map((count, layer) => Array.from({ length: count }, (_, index) => ({
    x: xs[layer], y: 150 + (index - (count - 1) / 2) * Math.min(48, 180 / Math.max(1, count - 1)),
  })));
  return <LocalizedContent><g>
    {positions.slice(0, -1).map((column, layer) => column.map((from, i) => positions[layer + 1].map((to, j) =>
      <Flow key={layer + "-" + i + "-" + j} d={"M " + (from.x + 7) + " " + from.y + " L " + (to.x - 7) + " " + to.y}
        delay={(layer * 7 + i * 2 + j) * .045} color={(i + j + layer) % 3 === 0 ? P.sage : P.terracotta}/>)))}
    {positions.map((column, layer) => column.map((point, index) =>
      <g key={layer + "-" + index} className="msv-neuron">
        <circle cx={point.x} cy={point.y} r="12" fill="#fff" stroke={layer === 0 ? P.blue : layer === layers.length - 1 ? P.terracotta : P.line} strokeWidth="1.5"/>
        <circle cx={point.x} cy={point.y} r="4.2" fill={layer === 0 ? P.blue : layer === layers.length - 1 ? P.terracotta : P.sage} opacity=".8"/>
      </g>))}
    <Label x={70} y={38}>Input</Label><Label x={250} y={38}>Hidden layer 1</Label>
    <Label x={440} y={38}>Hidden layer 2</Label><Label x={610} y={38}>Output</Label>
    {pinn && <>
      <Flow d="M 623 150 C 660 150 650 82 680 82" color={P.sage}/>
      <Flow d="M 623 150 C 660 150 650 218 680 218" color={P.gold} delay={.8}/>
      <Box x={678} y={82} w={78} h={40} title="PDE" subtitle="residual" color={P.sage}/>
      <Box x={678} y={218} w={78} h={40} title="Boundary" subtitle="residual" color={P.gold}/>
      <Box x={570} y={274} w={130} h={34} title="Composite loss" color={P.terracotta}/>
    </>}
  </g></LocalizedContent>;
}

function LinearGraphic() {
  const ys = [82, 150, 218];
  return <LocalizedContent><g>
    {ys.map((y, i) => <g key={i}>
      <Flow d={"M 125 " + y + " L 330 150"} delay={i * .35} color={i === 1 ? P.sage : P.blue}/>
      <Label x={225} y={y + (150 - y) * .5 - 7}>{"w" + (i + 1)}</Label>
      <Dot x={92} y={y} color={P.blue} ring/>
      <Label x={92} y={y + 27}>{"x" + (i + 1)}</Label>
    </g>)}
    <Box x={385} y={150} w={118} h={62} title="Σ wᵢxᵢ + b" subtitle="weighted sum" color={P.terracotta}/>
    <Flow d="M 448 150 L 570 150" delay={.6} color={P.terracotta}/>
    <Dot x={615} y={150} r={12} color={P.terracotta} ring/>
    <Label x={615} y={181}>ŷ</Label><Label x={385} y={242}>Linear mapping</Label>
  </g></LocalizedContent>;
}

function NeighborsGraphic() {
  const points = [
    [95,78,"a"],[150,112,"a"],[215,72,"a"],[275,104,"a"],[335,76,"a"],
    [112,222,"b"],[190,198,"b"],[260,238,"b"],[330,210,"b"],[408,248,"b"],
    [470,86,"a"],[530,226,"b"],[600,112,"a"],[635,232,"b"],
  ] as const;
  const query = { x: 365, y: 155 };
  const neighbours = [1,3,6,8,9];
  return <LocalizedContent><g>
    <path d="M 48 36 L 48 270 L 670 270" fill="none" stroke={P.line} strokeWidth="1"/>
    <Label x={360} y={292}>Feature space</Label>
    {neighbours.map((index, i) => {
      const p = points[index];
      return <Flow key={index} d={"M " + query.x + " " + query.y + " L " + p[0] + " " + p[1]} color={P.terracotta} delay={i * .22}/>;
    })}
    {points.map(([x,y,group], i) => <Dot key={i} x={x} y={y} r={neighbours.includes(i) ? 7 : 5}
      color={group === "a" ? P.blue : P.sage} ring={neighbours.includes(i)}/>)}
    <circle cx={query.x} cy={query.y} r="16" fill="#fff" stroke={P.terracotta} strokeWidth="2"/>
    <path d={"M " + (query.x - 7) + " " + query.y + " H " + (query.x + 7) + " M " + query.x + " " + (query.y - 7) + " V " + (query.y + 7)} stroke={P.terracotta} strokeWidth="1.5"/>
    <Label x={query.x} y={query.y - 25}>Query</Label>
    <Box x={580} y={170} w={120} h={48} title="K = 5" subtitle="majority vote" color={P.terracotta}/>
  </g></LocalizedContent>;
}

function TreeGraphic() {
  const nodes = [
    {x:360,y:54,title:"x₁ ≤ 0.42",color:P.terracotta,leaf:false},
    {x:205,y:148,title:"x₂ ≤ 1.7",color:P.blue,leaf:false},
    {x:515,y:148,title:"x₃ ≤ 0.6",color:P.blue,leaf:false},
    {x:105,y:252,title:"Class A",color:P.sage,leaf:true},
    {x:300,y:252,title:"Class B",color:P.terracotta,leaf:true},
    {x:430,y:252,title:"Class A",color:P.sage,leaf:true},
    {x:620,y:252,title:"Class B",color:P.terracotta,leaf:true},
  ];
  const edges = [[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]];
  return <LocalizedContent><g>
    {edges.map(([a,b], i) => <Flow key={i} d={"M " + nodes[a].x + " " + (nodes[a].y + 20) + " L " + nodes[b].x + " " + (nodes[b].y - 19)} color={P.sage} delay={i * .18}/>)}
    {nodes.map((node, i) => <g key={i}>
      <rect x={node.x - (node.leaf ? 54 : 62)} y={node.y - 19} width={node.leaf ? 108 : 124} height="38" rx="8"
        fill="#fff" stroke={node.color} strokeWidth={node.leaf ? 1.5 : 1.1}/>
      <text x={node.x} y={node.y + 4} textAnchor="middle" className="msv-node-label">{node.title}</text>
    </g>)}
    <Label x={205} y={205}>yes</Label><Label x={515} y={205}>no</Label>
  </g></LocalizedContent>;
}

function CnnGraphic() {
  const cells = Array.from({length:16},(_,i)=>({x:55+(i%4)*20,y:83+Math.floor(i/4)*20,opacity:.18+((i*7)%8)*.08}));
  return <LocalizedContent><g>
    <Label x={92} y={45}>Input image</Label>
    {cells.map((cell,i)=><rect key={i} x={cell.x} y={cell.y} width="17" height="17" rx="2" fill={P.blue} fillOpacity={cell.opacity}/>)}
    <rect x="75" y="103" width="40" height="40" fill="none" stroke={P.terracotta} strokeWidth="2" rx="2" className="msv-kernel-window"/>
    <Flow d="M 155 120 L 230 120" color={P.terracotta}/><Label x={195} y={91}>Convolution</Label>
    <g transform="translate(245 77)">
      {[0,1,2].map((layer)=><g key={layer} transform={"translate("+(layer*13)+" "+(layer*-5)+")"}>
        <rect width="74" height="94" rx="5" fill="#fff" stroke={P.sage} strokeWidth="1.3"/>
        {Array.from({length:9},(_,i)=><rect key={i} x={9+(i%3)*18} y={14+Math.floor(i/3)*22} width="14" height="17" rx="2"
          fill={P.sage} fillOpacity={.18+((i+layer)%4)*.12}/>)}
      </g>)}
    </g>
    <Label x={292} y={194}>Feature maps</Label>
    <Flow d="M 355 120 L 420 120" color={P.sage}/>
    <Box x={470} y={120} w={90} h={58} title="Pooling" subtitle="downsample" color={P.gold}/>
    <Flow d="M 520 120 L 590 120" color={P.terracotta}/>
    {[0,1,2].map(i=><Dot key={i} x={615} y={83+i*38} color={P.blue}/>)}
    <Flow d="M 625 120 L 675 120" color={P.terracotta}/>
    <Box x={680} y={120} w={76} h={58} title="Head" subtitle="predict" color={P.terracotta}/>
  </g></LocalizedContent>;
}

function TransformerGraphic() {
  return <LocalizedContent><g>
    {[0,1,2,3].map(i=><g key={i}>
      <rect x={34+i*38} y="112" width="30" height="48" rx="5" fill="#fff" stroke={P.blue}/>
      <text x={49+i*38} y="140" textAnchor="middle" className="msv-node-label">{"t"+(i+1)}</text>
    </g>)}
    <Label x={90} y={90}>Tokens</Label>
    <Flow d="M 190 136 L 245 136" color={P.terracotta}/>
    <Box x={295} y={136} w={86} h={70} title="Q · K · V" subtitle="projections" color={P.blue}/>
    <Flow d="M 340 136 C 375 136 370 65 415 65" color={P.sage}/>
    <Flow d="M 340 136 L 415 136" color={P.sage} delay={.4}/>
    <Flow d="M 340 136 C 375 136 370 207 415 207" color={P.sage} delay={.8}/>
    {["Query","Key","Value"].map((label,i)=><Box key={label} x={445} y={65+i*71} w={78} h={38} title={label} color={P.sage}/>)}
    <Flow d="M 485 65 C 525 65 515 136 555 136" color={P.terracotta}/>
    <Flow d="M 485 136 L 555 136" color={P.terracotta} delay={.3}/>
    <Flow d="M 485 207 C 525 207 515 136 555 136" color={P.terracotta} delay={.6}/>
    <rect x="570" y="93" width="80" height="86" rx="7" fill="#fff" stroke={P.gold}/>
    {Array.from({length:16},(_,i)=><rect key={i} x={580+(i%4)*16} y={103+Math.floor(i/4)*16} width="13" height="13" rx="2"
      fill={P.gold} fillOpacity={.16+((i*5)%8)*.09}/>)}
    <Label x={610} y={197}>Attention</Label>
    <Flow d="M 650 136 L 684 136" color={P.terracotta}/>
    <Box x={688} y={136} w={64} h={54} title="FFN" subtitle="output" color={P.terracotta}/>
  </g></LocalizedContent>;
}

function DiffusionGraphic() {
  return <LocalizedContent><g>
    <Label x={75} y={55}>Data x₀</Label><Label x={245} y={55}>Forward noising</Label>
    <Label x={430} y={55}>Denoiser εθ</Label><Label x={650} y={55}>Generated x₀</Label>
    {[0,1,2,3].map(step=><g key={step} transform={"translate("+(42+step*65)+" 104)"}>
      {Array.from({length:16},(_,i)=><rect key={i} x={(i%4)*11} y={Math.floor(i/4)*11} width="9" height="9" rx="1.5"
        fill={step===0?P.sage:P.blue} fillOpacity={step===0?.22+((i*3)%6)*.1:.12+((i*7+step*4)%9)*.08}/>)}
    </g>)}
    <Flow d="M 115 126 L 180 126" color={P.blue}/><Flow d="M 310 126 L 370 126" color={P.blue}/>
    <Flow d="M 495 126 L 550 126" color={P.terracotta}/>
    <Box x={430} y={225} w={154} h={62} title="Time-conditioned" subtitle="noise predictor" color={P.terracotta}/>
    <Flow d="M 430 165 L 430 190" color={P.terracotta}/>
    <path d="M 550 126 C 610 126 610 225 550 225" fill="none" stroke={P.sage} strokeDasharray="4 5" strokeWidth="1.5"/>
    <Label x={270} y={180}>t → T</Label><Label x={635} y={180}>T → 0</Label>
    <Label x={270} y={245}>Gradually add noise</Label><Label x={650} y={245}>Iteratively denoise</Label>
  </g></LocalizedContent>;
}

function RbfNetworkGraphic() {
  const centers = [65,112,159,206,253].map((y,i)=>({x:340+(i%2)*12,y}));
  return <LocalizedContent><g>
    <Dot x={70} y={116} color={P.blue} ring/><Label x={70} y={147}>x₁</Label>
    <Dot x={70} y={196} color={P.blue} ring/><Label x={70} y={227}>x₂</Label>
    {centers.map((point,i)=><g key={i}>
      <Flow d={"M 88 116 C 170 116 220 "+point.y+" "+(point.x-24)+" "+point.y} color={P.blue} delay={i*.14}/>
      <circle cx={point.x} cy={point.y} r="22" fill={P.sage} fillOpacity=".07" stroke={P.sage} strokeOpacity=".55" strokeDasharray="3 4"/>
      <Dot x={point.x} y={point.y} color={P.sage} ring/>
      <Label x={point.x} y={point.y+37}>{"φ"+(i+1)}</Label>
    </g>)}
    <Flow d="M 390 159 L 540 159" color={P.terracotta}/>
    <Box x={600} y={159} w={120} h={62} title="Σ wₖφₖ(x)" subtitle="linear output" color={P.terracotta}/>
    <Label x={340} y={30}>Gaussian centres</Label>
  </g></LocalizedContent>;
}

function KernelGraphic() {
  const points = [[82,76,-1],[122,112,-1],[175,78,-1],[225,126,-1],[270,84,-1],[100,220,1],[165,196,1],[218,240,1],[275,205,1],[315,242,1]] as const;
  return <LocalizedContent><g>
    <rect x="35" y="35" width="330" height="235" rx="9" fill="#fff" stroke={P.line}/>
    <path d="M 48 150 H 350 M 195 45 V 260" stroke={P.line} strokeWidth="1"/>
    <path d="M 55 200 C 100 185 115 155 150 160 S 225 195 245 165 S 300 125 340 145" fill="none" stroke={P.terracotta} strokeWidth="2.3"/>
    {points.map(([x,y,label],i)=><g key={i}>
      {(i===1||i===6||i===8)&&<circle cx={x} cy={y} r="11" fill="none" stroke={P.gold} strokeWidth="1.6" className="msv-ring"/>}
      <Dot x={x} y={y} r={5} color={label<0?P.blue:P.sage}/>
    </g>)}
    <Label x={195} y={291}>Input feature space</Label>
    <Flow d="M 380 150 L 450 150" color={P.terracotta}/>
    <Box x={510} y={150} w={110} h={62} title="RBF kernel" subtitle="K(x, z)" color={P.gold}/>
    <Flow d="M 566 150 L 630 150" color={P.terracotta}/>
    <Box x={670} y={150} w={84} h={62} title="Margin" subtitle="f(x) = 0" color={P.sage}/>
    <Label x={510} y={205}>Similarity mapping</Label>
  </g></LocalizedContent>;
}

function AdaBoostGraphic() {
  return <LocalizedContent><g>
    <Box x={85} y={145} w={116} h={60} title="Sample weights" subtitle="D₁" color={P.blue}/>
    <Flow d="M 145 145 L 230 145" color={P.terracotta}/>
    {[0,1,2].map(i=><g key={i}>
      <Box x={290+i*160} y={145} w={104} h={64} title={"Weak tree "+(i+1)} subtitle={"h"+(i+1)+"(x)"} color={i===2?P.terracotta:P.sage}/>
      {i<2&&<Flow d={"M "+(342+i*160)+" 145 L "+(370+i*160)+" 145"} color={P.terracotta} delay={i*.4}/>}
      {i<2&&<Flow d={"M "+(342+i*160)+" 180 C "+(342+i*160)+" 240 "+(450+i*160)+" 240 "+(450+i*160)+" 180"} color={P.gold} delay={i*.5}/>}
    </g>)}
    <Label x={400} y={75}>Increase weight on hard examples</Label>
    <Flow d="M 610 145 L 675 145" color={P.terracotta}/>
    <Box x={680} y={145} w={76} h={60} title="Vote" subtitle="Σ αₘhₘ" color={P.gold}/>
  </g></LocalizedContent>;
}

function GradientBoostingGraphic() {
  return <LocalizedContent><g>
    <Box x={75} y={145} w={110} h={58} title="F₀(x)" subtitle="initial guess" color={P.blue}/>
    <Flow d="M 130 145 L 205 145" color={P.terracotta}/>
    <Box x={255} y={145} w={92} h={58} title="Residuals" subtitle="−∇L" color={P.gold}/>
    <Flow d="M 302 145 L 370 145" color={P.terracotta}/>
    <Box x={425} y={145} w={90} h={58} title="Tree 1" subtitle="fit residuals" color={P.sage}/>
    <Flow d="M 470 145 L 535 145" color={P.terracotta}/>
    <Box x={585} y={145} w={96} h={58} title="F₁(x)" subtitle="F₀ + ηh₁" color={P.blue}/>
    <Flow d="M 632 145 C 660 145 655 235 585 235" color={P.gold}/>
    <Box x={585} y={235} w={96} h={42} title="Next round" color={P.terracotta}/>
    <Label x={355} y={48}>Additive corrections</Label>
  </g></LocalizedContent>;
}

function ForestGraphic() {
  const treeX = [245,390,535];
  return <LocalizedContent><g>
    <Box x={88} y={150} w={124} h={62} title="Bootstrap" subtitle="sample data" color={P.blue}/>
    {treeX.map((x,i)=><g key={i}>
      <Flow d={"M 150 150 C 185 150 185 "+(80+i*70)+" "+(x-48)+" "+(80+i*70)} color={P.sage} delay={i*.25}/>
      <path d={"M "+x+" "+(105+i*34)+" L "+(x-40)+" "+(155+i*34)+" L "+(x+40)+" "+(155+i*34)+" Z"} fill="#fff" stroke={P.sage} strokeWidth="1.4"/>
      <path d={"M "+x+" "+(155+i*34)+" V "+(183+i*34)+" M "+(x-40)+" "+(155+i*34)+" V "+(183+i*34)+" M "+(x+40)+" "+(155+i*34)+" V "+(183+i*34)} stroke={P.line} strokeWidth="1"/>
      <Label x={x} y={95+i*34}>{"Tree "+(i+1)}</Label>
    </g>)}
    <Flow d="M 575 165 L 640 165" color={P.terracotta}/>
    <Box x={680} y={165} w={76} h={62} title="Vote" subtitle="average" color={P.terracotta}/>
  </g></LocalizedContent>;
}

function CatBoostGraphic() {
  return <LocalizedContent><g>
    <Box x={80} y={145} w={124} h={66} title="Ordered stats" subtitle="categorical data" color={P.blue}/>
    <Flow d="M 142 145 L 230 145" color={P.terracotta}/>
    <g>
      <rect x="260" y="75" width="210" height="150" rx="8" fill="#fff" stroke={P.sage}/>
      <path d="M 260 125 H 470 M 260 175 H 470 M 365 75 V 225" stroke={P.sage} strokeWidth="1.3"/>
      <text x="365" y="58" textAnchor="middle" className="msv-label">Symmetric tree</text>
      <Label x={312} y={105}>Split A</Label><Label x={417} y={105}>Split A</Label>
      <Label x={312} y={155}>Split B</Label><Label x={417} y={155}>Split B</Label>
      <Label x={312} y={205}>Leaf 1</Label><Label x={417} y={205}>Leaf 2</Label>
    </g>
    <Flow d="M 470 145 L 555 145" color={P.terracotta}/>
    <Box x={620} y={145} w={116} h={64} title="Leaf values" subtitle="regularized" color={P.gold}/>
  </g></LocalizedContent>;
}

export function ModelStructureViewer({ slug, name, color, architecture, compact = false }: Props) {
  const { language } = useLanguage();
  const spec = getModelStructureSpec(slug);
  const [active, setActive] = useState(0);
  if (!spec) return <LocalizedContent><div className="msv-fallback">Structure diagram is being prepared for this model.</div></LocalizedContent>;
  const stage = Math.min(active, architecture.length - 1);
  const graphic = (() => {
    switch (spec.kind) {
      case "linear": return <LinearGraphic/>;
      case "neighbors": return <NeighborsGraphic/>;
      case "tree": return <TreeGraphic/>;
      case "network": return <NetworkGraphic/>;
      case "cnn": return <CnnGraphic/>;
      case "transformer": return <TransformerGraphic/>;
      case "diffusion": return <DiffusionGraphic/>;
      case "pinn": return <NetworkGraphic pinn/>;
      case "adaboost": return <AdaBoostGraphic/>;
      case "gradient-boosting": return <GradientBoostingGraphic/>;
      case "random-forest": return <ForestGraphic/>;
      case "catboost": return <CatBoostGraphic/>;
      case "rbf-network": return <RbfNetworkGraphic/>;
      case "rbf-svm": return <KernelGraphic/>;
    }
  })();

  return <LocalizedContent><div className={"model-structure-viewer" + (compact ? " msv-compact" : "")} style={{ "--msv-accent": color } as CSSProperties}>
    {!compact && <div className="msv-heading">
      <div><span className="msv-eyebrow">{spec.eyebrow}</span><h3>{translateLabText(name, language)} · {language === "zh" ? "结构示意图" : "structure map"}</h3><p>{spec.summary}</p></div>
      <span className="msv-concept-tag">Conceptual structure</span>
    </div>}
    <div className="msv-canvas">
      <svg className="msv-svg" viewBox="0 0 720 310" role={compact ? undefined : "img"}
        aria-hidden={compact ? true : undefined}
        aria-label={compact ? undefined : name + " conceptual structure diagram"}>
        <path d="M 0 155 H 720" stroke="#e9e5dd" strokeWidth=".6" strokeDasharray="2 8"/>
        {graphic}
      </svg>
      {compact && <span className="msv-compact-label">{"network" === spec.kind || "cnn" === spec.kind || "transformer" === spec.kind || "diffusion" === spec.kind || "pinn" === spec.kind || "rbf-network" === spec.kind ? "NETWORK" : "ALGORITHM STRUCTURE"}</span>}
    </div>
    {!compact && <>
      <div className="msv-step-list" aria-label="Structure stages">
        {architecture.map((label, index) => <button key={index + "-" + label} type="button"
          className={stage === index ? "is-selected" : ""} onClick={() => setActive(index)} aria-pressed={stage === index}>
          <span>{String(index + 1).padStart(2, "0")}</span>{label}
        </button>)}
      </div>
      <div className="msv-stage-detail" aria-live="polite">
        <span>{"STAGE " + String(stage + 1).padStart(2, "0") + " / " + String(architecture.length).padStart(2, "0")}</span>
        <strong>{architecture[stage]}</strong>
        <p>{spec.stageDetails[stage] || spec.summary}</p>
      </div>
    </>}
  </div></LocalizedContent>;
}
