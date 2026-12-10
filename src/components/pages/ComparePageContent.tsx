"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export function ComparePageContent() {
  const { t } = useLanguage();
  return <div className="page-wrap">
    <div className="page-intro"><h1>{t("compareTitle")}</h1><p>{t("compareDescription")}</p></div>
    <div className="resource-grid">
      <div className="resource-card"><h3>{t("compareKnnTitle")}</h3><p>{t("compareKnnDescription")}</p><Link href="/models/knn">{t("understandKnn")} <ArrowUpRight size={14}/></Link></div>
      <div className="resource-card"><h3>{t("compareRegressionTitle")}</h3><p>{t("compareRegressionDescription")}</p><Link href="/models/linear-regression">{t("startRegression")} <ArrowUpRight size={14}/></Link></div>
    </div>
    <div className="quiet-note" style={{ marginTop: 16 }}>{t("compareNote")}</div>
  </div>;
}
