"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Atom, BookOpenText, FlaskConical, GitBranch, Trees } from "lucide-react";
import { ModelCard } from "@/components/ModelCard";
import { NetworkArtwork } from "@/components/NetworkArtwork";
import { familyDescriptions, families, featuredModels, labPages, models, type ModelFamily } from "@/content/models";
import { useLanguage, translateFamily, translateFamilySummary } from "@/lib/i18n";

const familyStyle: Record<ModelFamily, { icon: typeof GitBranch; hue: string }> = {
  "Classical ML": { icon: GitBranch, hue: "sage" },
  "Ensemble Learning": { icon: Trees, hue: "ensemble" },
  "Deep Learning": { icon: Atom, hue: "blue" },
  "Generative AI": { icon: BookOpenText, hue: "coral" },
  "Scientific ML": { icon: FlaskConical, hue: "gold" },
};

export function HomePageContent() {
  const { language, t } = useLanguage();
  const count = (value: number, en: string, zh: string) => language === "zh" ? value + zh : value + " " + en + (value === 1 ? "" : "s");
  return <div className="page-wrap home-page">
    <section className="hero-panel">
      <div className="hero-copy">
        <h1>{t("homeTitleLead")} <em>{t("homeTitleEmphasis")}</em> {t("homeTitleTail")}</h1>
        <p>{t("homeDescription")}</p>
        <div className="hero-actions">
          <Link className="button-primary" href="/models">{t("exploreModels")} <ArrowRight size={16}/></Link>
          <Link className="button-secondary" href="/lab">{t("liveExperiment")}</Link>
        </div>
        <div className="hero-facts">
          <span><strong>{models.length}</strong> {t("curatedModels")}</span>
          <span><strong>{families.length}</strong> {t("modelFamilies")}</span>
          <span><strong>{labPages.length + 1}</strong> {t("liveLaboratories")}</span>
        </div>
      </div>
      <NetworkArtwork />
    </section>

    <section className="section-block">
      <div className="section-heading">
        <div><h2>{t("exploreFamilies")}</h2><p>{t("familyIntro")}</p></div>
        <Link href="/atlas" className="text-link">{t("openAtlas")} <ArrowUpRight size={15}/></Link>
      </div>
      <div className="family-grid">
        {families.map((label) => {
          const { icon: Icon, hue } = familyStyle[label];
          const familyCount = models.filter((model) => model.family === label).length;
          return <Link href={"/models?family=" + encodeURIComponent(label)} className={"family-card family-" + hue} key={label}>
            <span className="family-icon"><Icon size={19} strokeWidth={1.7}/></span>
            <h3>{translateFamily(label, language)}</h3>
            <p>{translateFamilySummary(label, familyDescriptions[label], language)}</p>
            <span className="family-count">{count(familyCount, "model", " 个模型")}</span>
          </Link>;
        })}
      </div>
    </section>

    <section className="section-block">
      <div className="section-heading">
        <div><h2>{t("selectedModels")}</h2><p>{t("selectedModelsIntro")}</p></div>
        <Link href="/models" className="text-link">{t("browseAll")} {models.length} <ArrowUpRight size={15}/></Link>
      </div>
      <div className="model-grid">{featuredModels.map((model) => <ModelCard key={model.slug} model={model}/>)}</div>
    </section>

    <section className="lab-feature">
      <div className="lab-feature-icon"><FlaskConical size={22} strokeWidth={1.7}/></div>
      <div><h2>{t("featureTitle")}</h2><p>{t("featureDescription")}</p></div>
      <Link className="button-primary" href="/lab/linear-regression">{t("launchExperiment")} <ArrowRight size={16}/></Link>
    </section>
  </div>;
}
