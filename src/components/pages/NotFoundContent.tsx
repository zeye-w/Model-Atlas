"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export function NotFoundContent() {
  const { t } = useLanguage();
  return <div className="page-wrap">
    <div className="page-intro"><h1>{t("notFoundTitle")}</h1><p>{t("notFoundDescription")}</p></div>
    <Link className="button-primary" href="/models">{t("browseModels")} <ArrowRight size={16}/></Link>
  </div>;
}
