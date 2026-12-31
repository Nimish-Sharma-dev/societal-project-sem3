import { useState, type ReactNode } from "react";
import { t } from "../locales";
import type { HealthResponse } from "../types/module";
import { Icon, LabMark, type IconName } from "./Icons";
import { routeHash, type Page, type Route } from "./navigation";

const navigation: Array<{ page: Exclude<Page, "module" | "landing" | "hologram-setup">; icon: IconName }> = [
  { page: "dashboard", icon: "dashboard" },
  { page: "modules", icon: "modules" },
  { page: "saved", icon: "saved" },
  { page: "progress", icon: "progress" },
  { page: "guide", icon: "guide" },
  { page: "about", icon: "about" },
  { page: "status", icon: "status" },
];

export function isServiceReady(health: HealthResponse | null): boolean {
  return !!health && health.ollama_reachable && health.ollama_model_installed &&
    health.whisper_ready && health.kokoro_ready && (!health.fastrtc_enabled || health.fastrtc_mounted);
}

export function LabLayout({ route, health, children }: { route: Route; health: HealthResponse | null; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const current = route.page === "module" ? "modules" : route.page === "hologram-setup" ? "guide" : route.page;
  const ready = isServiceReady(health);
  return <div className="lab-layout">
    <aside className="lab-sidebar">
      <div className="sidebar-top">
        <a className="lab-brand" href="#/" aria-label={t("app.title")} onClick={() => setMenuOpen(false)}>
          <LabMark /><span><strong>{t("app.brand")}</strong><small>{t("app.brandCaption")}</small></span>
        </a>
        <button className="mobile-menu-button btn" type="button" aria-expanded={menuOpen}
          aria-controls="lab-navigation" onClick={() => setMenuOpen((open) => !open)}>
          <Icon name="menu" size={18} />{t(menuOpen ? "nav.closeMenu" : "nav.openMenu")}
        </button>
      </div>
      <div className="nav-label">{t("nav.label")}</div>
      <nav id="lab-navigation" className={menuOpen ? "lab-nav menu-open" : "lab-nav"} aria-label={t("nav.label")}>
        {navigation.map(({ page, icon }) => <a key={page} href={routeHash({ page })}
          className={current === page ? "nav-item selected" : "nav-item"} aria-current={current === page ? "page" : undefined}
          onClick={() => setMenuOpen(false)}>
          <Icon name={icon} /><span>{t(`nav.${page}`)}</span>
        </a>)}
      </nav>
      <div className="sidebar-bottom">
        <span className="sidebar-icon"><Icon name="lab" size={21} /></span>
        <div><strong>{t("app.localLab")}</strong><small>{t("app.localCaption")}</small></div>
      </div>
    </aside>
    <div className="lab-main">
      <header className="lab-header">
        <div className="breadcrumb"><span>{t("app.brand")}</span><span aria-hidden="true">/</span>
          <strong>{route.page === "module" ? t("nav.workspace") : route.page === "hologram-setup" ? t("setup.title") : route.page === "landing" ? t("app.brand") : t(`nav.${route.page}`)}</strong></div>
        <a href="#/status" className="service-link"><span className={ready ? "status-dot ready" : "status-dot"} />
          {t(ready ? "status.ready" : "status.check")}</a>
      </header>
      <div className="page-content">{children}</div>
    </div>
  </div>;
}
