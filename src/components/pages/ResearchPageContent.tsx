"use client";

import { ExternalLink } from "lucide-react";
import { models } from "@/content/models";
import { useLanguage, translateFamily } from "@/lib/i18n";
import { translateLabText } from "@/lib/localized-content";

export function ResearchPageContent() {
  const { language, t } = useLanguage();
  return <div className="page-wrap">
    <div className="page-intro"><h1>{t("researchTitle")}</h1><p>{t("researchDescription")}</p></div>
    <div className="resource-grid">
      {models.map((model) => <div className="resource-card" key={model.slug} style={{ "--model-color": model.color } as React.CSSProperties}>
        <div className="resource-meta"><span className="acronym">{model.acronym}</span>{model.paper.year}</div>
        <h3 title={model.paper.name}>{translateLabText(model.paper.name, language)}</h3>
        <p>{language === "zh" ? model.chineseName : model.name} · {translateFamily(model.family, language)}</p>
        <a href={model.paper.url} target="_blank" rel="noreferrer">{t("openReference")} <ExternalLink size={14}/></a>
      </div>)}
    </div>
  </div>;
}
