"use client";

import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { ModeBadge } from "@/components/ModelCard";
import { labPages, plannedLabs } from "@/content/models";
import { getLabTranslation, plannedLabNamesZh, useLanguage } from "@/lib/i18n";
import { translateLabText } from "@/lib/localized-content";

export function LabIndexPageContent() {
  const { language, t } = useLanguage();
  return <div className="page-wrap">
    <div className="page-intro"><h1>{t("labIndexTitle")}</h1><p>{t("labIndexDescription")}</p></div>
    <div className="lab-list">
      {labPages.map((lab) => {
        const copy = getLabTranslation(lab.href, lab.title, lab.description, language);
        return <div className="lab-list-card" key={lab.href}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}><span className="lab-icon"><FlaskConical size={19} strokeWidth={1.7}/></span><ModeBadge mode={lab.mode}/></div>
          <h2>{copy.title}</h2><p>{copy.description}</p>
          {lab.models.length > 1 && <div className="tag-row">{lab.models.map((m) => <span className="tag" key={m.slug}>{language === "zh" ? m.chineseName : m.name}</span>)}</div>}
          <Link href={lab.href} className="button-primary">{t("openLab")} {copy.title} <ArrowRight size={16}/></Link>
        </div>;
      })}
      <div className="lab-list-card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}><span className="lab-icon"><FlaskConical size={19} strokeWidth={1.7}/></span><ModeBadge mode="live-computation"/></div>
        <h2>{language === "zh" ? "地震正演与速度反演" : "2D Seismic Modelling & Inversion"}</h2>
        <p>{language === "zh" ? "构建非均匀声学波场，检查多炮地震记录，并使用离散伴随状态梯度恢复地下速度模型。" : "Build heterogeneous acoustic wavefields, inspect multi-shot seismic gathers and recover a velocity model with a discrete adjoint-state gradient."}</p>
        <div className="tag-row"><span className="tag">FDTD</span><span className="tag">{language === "zh" ? "炮集" : "Shot gathers"}</span><span className="tag">{language === "zh" ? "伴随状态反演" : "Adjoint inversion"}</span></div>
        <Link href="/lab/seismic-inversion" className="button-primary">{t("openLab")} {language === "zh" ? "地震反演实验室" : "seismic inversion lab"} <ArrowRight size={16}/></Link>
      </div>
      {plannedLabs.length > 0 && <div className="lab-list-card lab-roadmap"><h2>{t("comingNext")}</h2>
        <ul>{plannedLabs.map((model) => <li key={model.slug}><strong>{language === "zh" ? (plannedLabNamesZh[model.slug] ?? model.chineseName) : model.name}</strong><span>{translateLabText(model.labPlan ?? "", language)}</span></li>)}</ul>
      </div>}
    </div>
  </div>;
}
