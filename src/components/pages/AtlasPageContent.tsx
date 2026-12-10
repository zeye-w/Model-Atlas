"use client";

import Link from "next/link";
import { families, models } from "@/content/models";
import { useLanguage, translateFamily } from "@/lib/i18n";

export function AtlasPageContent() {
  const { language, t } = useLanguage();
  return <div className="page-wrap">
    <div className="page-intro"><h1>{t("atlasTitle")}</h1><p>{t("atlasDescription")}</p></div>
    <div className="atlas-board">
      <div className="atlas-center"><strong>{t("machineLearning")}</strong><span>{t("atlasCenterSubtitle")}</span></div>
      <div className="atlas-columns">
        {families.map((family) => <div className="atlas-family" key={family}>
          <div className="atlas-family-title">{translateFamily(family, language)}</div>
          {models.filter((model) => model.family === family).map((model) => <Link key={model.slug} className="atlas-model-link" href={"/models/" + model.slug} style={{ "--model-color": model.color } as React.CSSProperties}>
            <span className="acronym">{model.acronym}</span>{language === "zh" ? model.chineseName : model.name}
          </Link>)}
        </div>)}
      </div>
      <p className="atlas-footnote">{t("atlasFootnote")}</p>
    </div>
  </div>;
}
