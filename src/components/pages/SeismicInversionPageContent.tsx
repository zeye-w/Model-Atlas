"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ModeBadge } from "@/components/ModelCard";
import { SeismicInversionLab } from "@/components/SeismicInversionLab/SeismicInversionLab";
import { useLanguage } from "@/lib/i18n";

export function SeismicInversionPageContent() {
  const { t } = useLanguage();
  return <div className="page-wrap">
    <div className="detail-topline"><Link href="/lab" className="back-link"><ArrowLeft size={15}/> {t("seismicBack")}</Link><ModeBadge mode="live-computation"/></div>
    <div className="page-intro"><h1>{t("seismicPageTitle")}</h1><p>{t("seismicPageDescription")}</p></div>
    <SeismicInversionLab/>
  </div>;
}
