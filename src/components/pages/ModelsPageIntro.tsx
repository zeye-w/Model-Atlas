"use client";

import { useLanguage } from "@/lib/i18n";

export function ModelsPageIntro() {
  const { t } = useLanguage();
  return <div className="page-intro"><h1>{t("modelsTitle")}</h1><p>{t("modelsDescription")}</p></div>;
}
