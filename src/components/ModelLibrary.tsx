"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { families, models, type ModelFamily } from "@/content/models";
import { ModelCard } from "@/components/ModelCard";
import { useLanguage, translateFamily, translateModelSummary } from "@/lib/i18n";

export function ModelLibrary({ initialFamily }: { initialFamily?: string }) {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<ModelFamily | "All">(families.includes(initialFamily as ModelFamily) ? initialFamily as ModelFamily : "All");
  const filtered = useMemo(() => models.filter((model) => {
    const combined = [model.name, model.chineseName, model.acronym, model.summary, translateModelSummary(model.slug, model.summary, language), model.paradigm, model.family, ...model.tags].join(" ").toLowerCase();
    return (family === "All" || model.family === family) && combined.includes(query.trim().toLowerCase());
  }), [family, query, language]);
  return <>
    <div className="toolbar">
      <label className="search-field"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchModels")}/></label>
      <div className="filter-list" aria-label={t("filterByFamily")}>
        {(["All", ...families] as const).map((name) => <button key={name} type="button" className={"filter-pill " + (family === name ? "selected" : "")} onClick={() => setFamily(name)} aria-pressed={family === name}>{name === "All" ? t("all") : translateFamily(name, language)}</button>)}
      </div>
    </div>
    <div className="result-count" aria-live="polite">{language === "zh" ? "显示 " + filtered.length + " / " + models.length + " 个模型" : t("showing") + " " + filtered.length + " " + t("of") + " " + models.length + " " + t("modelsCount")}</div>
    {filtered.length ? <div className="model-grid">{filtered.map((model) => <ModelCard key={model.slug} model={model}/>)}</div> : <div className="empty-state">{t("noModels")}</div>}
  </>;
}
