"use client";

import { useLanguage } from "@/lib/i18n";

const pathKeys = [
  ["learnMath", "learnMathDescription"],
  ["learnClassical", "learnClassicalDescription"],
  ["learnNeural", "learnNeuralDescription"],
  ["learnModern", "learnModernDescription"],
  ["learnScientific", "learnScientificDescription"],
] as const;

export function LearnPageContent() {
  const { t } = useLanguage();
  return <div className="page-wrap">
    <div className="page-intro"><h1>{t("learnTitle")}</h1><p>{t("learnDescription")}</p></div>
    <div className="sequence-list">
      {pathKeys.map(([title, description], i) => <div className="sequence-item" key={title}>
        <span className="sequence-number">{i + 1}</span>
        <div><h3>{t(title)}</h3><p>{t(description)}</p></div>
      </div>)}
    </div>
    <div className="quiet-note" style={{ marginTop: 16 }}>{t("learnNote")}</div>
  </div>;
}
