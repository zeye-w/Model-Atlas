"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Atom, BookOpenText, Boxes, Compass, FlaskConical, GitCompareArrows, Github, GraduationCap, Menu, Search, Waypoints, X } from "lucide-react";
import { useEffect, useState } from "react";
import { buildCommitUrl, buildSha } from "@/lib/build-info";
import { useLanguage, type TranslationKey } from "@/lib/i18n";
import { localizedPageTitle } from "@/lib/page-title";

const navigation: { href: string; label: TranslationKey; icon: typeof Compass }[] = [
  { href: "/", label: "overview", icon: Compass },
  { href: "/atlas", label: "algorithmAtlas", icon: Atom },
  { href: "/models", label: "modelLibrary", icon: Boxes },
  { href: "/lab", label: "laboratory", icon: FlaskConical },
  { href: "/compare", label: "compare", icon: GitCompareArrows },
  { href: "/research", label: "research", icon: BookOpenText },
  { href: "/learn", label: "learningPaths", icon: GraduationCap },
];

function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useLanguage();
  return <div className={"language-switch" + (compact ? " language-switch-compact" : "")} role="group" aria-label={t("language")}>
    <button type="button" onClick={() => setLanguage("en")} aria-pressed={language === "en"}>EN</button>
    <button type="button" onClick={() => setLanguage("zh")} aria-pressed={language === "zh"}>中文</button>
  </div>;
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t, language } = useLanguage();
  return <>
    <Link className="brand" href="/" onClick={onNavigate} aria-label={t("homeLink")}>
      <span className="brand-emblem"><Waypoints size={17} strokeWidth={1.8} /></span>
      <span><strong>Model Atlas</strong><small>{t("brandTagline")}</small></span>
    </Link>
    <Link className="sidebar-search" href="/models" onClick={onNavigate}><Search size={15}/> {t("searchModels")}</Link>
    <nav className="sidebar-nav" aria-label={t("mainNavigation")}>
      {navigation.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
        return <Link onClick={onNavigate} className={"nav-link " + (active ? "active" : "")} href={href} key={href} aria-current={active ? "page" : undefined}>
          <Icon size={17} strokeWidth={1.75} /><span>{t(label)}</span>
        </Link>;
      })}
    </nav>
    <div className="sidebar-footer">
      <p>{t("sidebarDescription")}</p>
      <a className="sidebar-link" href="https://github.com/zeye-w/Model-Atlas" target="_blank" rel="noreferrer"><Github size={15}/> {t("viewGithub")} <ArrowUpRight size={13}/></a>
      <div className="sidebar-note"><span className="status-pulse"/><span>{t("version")} 0.1 · <a className="build-sha" href={buildCommitUrl} target="_blank" rel="noreferrer" title={language === "zh" ? "当前构建对应的 Git 提交" : "Commit this build was made from"}><code>{buildSha}</code></a></span></div>
      <LanguageToggle/>
    </div>
  </>;
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { t, language } = useLanguage();

  useEffect(() => {
    const title = localizedPageTitle(pathname, language);
    if (!title) return;
    const syncTitle = () => { if (document.title !== title) document.title = title; };
    syncTitle();
    // Next/Vinext may update metadata after a route transition.
    const observer = new MutationObserver(syncTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [pathname, language]);

  useEffect(() => { setMenuOpen(false); }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>(
      ".page-wrap > *, .family-card, .model-card, .lab-list-card, .resource-card, .atlas-family"
    );
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -36px 0px" });

    targets.forEach((target) => {
      target.classList.add("motion-pending");
      observer.observe(target);
    });
    return () => observer.disconnect();
  }, [pathname]);

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">{t("skipToContent")}</a>
    {menuOpen && <div className="mobile-overlay" onClick={() => setMenuOpen(false)} />}
    <aside id="site-sidebar" className={"sidebar site-sidebar " + (menuOpen ? "open" : "")}><SidebarContent onNavigate={() => setMenuOpen(false)}/></aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-button mobile-menu-trigger" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? t("closeNavigation") : t("openNavigation")} aria-expanded={menuOpen} aria-controls="site-sidebar">{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button>
          <Link className="topbar-brand" href="/">Model Atlas</Link>
        </div>
        <div className="topbar-actions"><LanguageToggle compact/><Link className="icon-button" href="/models" aria-label={t("searchModels")}><Search size={18}/></Link></div>
      </header>
      <main id="main-content" className="main-content">{children}</main>
      <footer className="site-footer"><span>{t("footerCopyright")}</span><span>{t("footerTagline")}</span></footer>
    </div>
  </div>;
}
