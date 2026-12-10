"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ModelDefinition } from "@/content/models";
import { ModelStructureViewer } from "@/components/ModelStructureViewer";
import { useLanguage, translateExecutionMode, translateFamily, translateModelLevel, translateModelSummary } from "@/lib/i18n";

export function ModeBadge({ mode }: { mode: ModelDefinition["executionMode"] }) {
  const { language } = useLanguage();
  const live = mode === "live-training" || mode === "live-computation";
  return <span className={"mode-badge " + (live ? "mode-live" : "mode-planned")}>{translateExecutionMode(mode, language)}</span>;
}

export function ModelCard({ model }: { model: ModelDefinition }) {
  const { language } = useLanguage();
  const name = language === "zh" ? model.chineseName : model.name;
  return <Link className="model-card" href={"/models/" + model.slug} style={{ "--model-color": model.color } as React.CSSProperties}>
    <div className="model-card-top"><span className="acronym">{model.acronym}</span><ModeBadge mode={model.executionMode}/></div>
    <div className="model-card-structure">
      <ModelStructureViewer slug={model.slug} name={name} color={model.color} architecture={model.architecture} compact/>
    </div>
    <h3>{name}</h3>
    {language === "en" && <div className="model-card-translation">{model.chineseName}</div>}
    <p>{translateModelSummary(model.slug, model.summary, language)}</p>
    <div className="model-card-bottom"><span>{translateFamily(model.family, language)} · {translateModelLevel(model.level, language)}</span><ArrowUpRight className="model-card-arrow" size={16}/></div>
  </Link>;
}
