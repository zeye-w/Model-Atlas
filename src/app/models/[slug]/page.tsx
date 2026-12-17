import { LocalizedContent, LocalizedText } from "@/lib/localized-content";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, CircleDashed, ExternalLink } from "lucide-react";
import { getModel, models } from "@/content/models";
import { ModeBadge } from "@/components/ModelCard";
import { ModelStructureViewer } from "@/components/ModelStructureViewer";
import { MlpLiveStructure } from "@/components/MlpLiveStructure";
import { CnnLiveStructure } from "@/components/CnnLiveStructure";
import { AttentionLiveStructure } from "@/components/AttentionLiveStructure";
import { AcousticWaveLab } from "@/components/AcousticWaveLab/AcousticWaveLab";
import "@/components/MlpLiveStructure.css";
import "@/components/CnnLiveStructure.css";
import "@/components/AttentionLiveStructure.css";
import "@/components/AcousticWaveLab/AcousticWaveLab.css";
import { Formula } from "@/components/Formula";

export function generateStaticParams() { return models.map((model)=>({slug:model.slug})); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const model = getModel(slug);
  return { title: model?.name ?? "Model", description: model?.summary };
}

export default async function ModelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = getModel(slug);
  if (!model) notFound();
  const live = model.executionMode === "live-training" || model.executionMode === "live-computation";
  return <LocalizedContent><div className="page-wrap">
    <div className="detail-topline"><Link href="/models" className="back-link"><ArrowLeft size={15}/> Model library</Link><ModeBadge mode={model.executionMode}/></div>
    <header id="overview" className="detail-header">
      <div>
        <h1><LocalizedText value={model.name} zh={model.chineseName}/></h1>
        <div className="detail-subtitle"><LocalizedText value={model.family}/> · <LocalizedText value={model.paradigm}/></div>
        <p><LocalizedText value={model.overview}/></p>
        <div className="tag-row">{model.tags.map((tag)=><span className="tag" key={tag}><LocalizedText value={tag}/></span>)}</div>
      </div>
      <div className="detail-symbol" style={{"--model-color":model.color} as React.CSSProperties} aria-hidden="true">{model.acronym}</div>
    </header>
    <nav className="detail-tabs" aria-label="Model sections"><a href="#overview">Overview</a><a href="#architecture">Architecture</a><a href="#mathematics">Mathematics</a><a href="#playground">Playground</a><a href="#research">Research</a></nav>
    <div className="detail-grid">
      <div>
        <section id="architecture" className="detail-panel">
          <h2>How information moves</h2>
          {model.slug === "mlp"
            ? <MlpLiveStructure/>
            : model.slug === "cnn"
              ? <CnnLiveStructure/>
              : model.slug === "transformer"
                ? <AttentionLiveStructure/>
                : model.slug === "pinn"
                  ? <AcousticWaveLab/>
                  : <ModelStructureViewer slug={model.slug} name={model.name} color={model.color} architecture={model.architecture}/>}
          <p className="architecture-disclaimer"><LocalizedText value={model.slug === "mlp"
            ? "The MLP view uses the same forward-pass, backpropagation and SGD functions as the full laboratory. The seeded XOR data is synthetic; only the flow-dash motion is illustrative."
            : model.slug === "cnn"
              ? "The CNN feature maps are computed from a seeded synthetic waveform and the current model weights. They are not field seismic traces."
              : model.slug === "transformer"
                ? "The attention matrices are real forward-pass calculations, but the demonstration heads are hand-constructed or seeded random, not trained Transformer weights."
                : model.slug === "pinn"
                  ? "This laboratory includes a source-driven 2D acoustic-wave PINN checked against an independent FDTD reference, a 2D Poisson field experiment, and a 1D oscillator inverse problem. The acoustic example uses a homogeneous medium and a quadratic sponge layer, not a PML or field seismic data."
                  : "The diagram is a conceptual view of the algorithm’s structure and information flow. It is not a live trace of learned weights or a particular training run."}/></p>
        </section>
        <section id="mathematics" className="detail-panel">
          <h2>Core formulation</h2>
          <Formula className="formula-box" latex={model.latex} label={model.name + " core formulation"}/>
          <p><LocalizedText value={model.formulaDescription}/></p>
          <div id="playground" className="detail-action">
            <div><strong><LocalizedText value={live ? "Run the equation, not just the animation." : "Interactive laboratory on the roadmap"}/></strong><p><LocalizedText value={live ? "Change real parameters and inspect the training loss." : "This model is documented; interactive computation has not shipped yet."}/></p></div>
            {live && model.lab ? <Link className="button-primary" href={model.lab.href}><LocalizedText value="Open lab"/> <ArrowUpRight size={14}/></Link> : <Link className="button-secondary" href="/lab"><LocalizedText value="Lab roadmap"/> <ArrowRight size={14}/></Link>}
          </div>
        </section>
      </div>
      <div>
        <section className="detail-panel">
          <h2>Research notes</h2>
          <h3>Where it works</h3>
          <ul>{model.useCases.map((s)=><li className="li-plain" key={s}><LocalizedText value={s}/></li>)}</ul>
          <h3>Strengths</h3>
          <ul>{model.strengths.map((s)=><li className="li-good" key={s}><CheckCircle2 size={15}/><LocalizedText value={s}/></li>)}</ul>
          <h3>Limitations</h3>
          <ul>{model.limitations.map((s)=><li className="li-limit" key={s}><CircleDashed size={15}/><LocalizedText value={s}/></li>)}</ul>
        </section>
        <section id="research" className="detail-panel">
          <h2>Further reading</h2>
          <a className="paper-link" href={model.paper.url} target="_blank" rel="noreferrer"><ExternalLink size={15}/><span><span translate="no">{model.paper.name}</span><small>{model.paper.year} · <LocalizedText value="External source"/></small></span></a>
          <h3 style={{marginTop:24}}>Connected models</h3>
          <div className="related-list">{model.related.map((id)=>{const related=getModel(id);return related?<Link key={id} href={"/models/"+id}><LocalizedText value={related.name} zh={related.chineseName}/> <ArrowUpRight size={13}/></Link>:null;})}</div>
        </section>
      </div>
    </div>
  </div></LocalizedContent>;
}
