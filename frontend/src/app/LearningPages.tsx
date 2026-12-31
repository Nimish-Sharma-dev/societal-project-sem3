import { useState } from "react";
import { t } from "../locales";
import type { HealthResponse, ModuleEntry } from "../types/module";
import { Icon, PendulumIllustration } from "./Icons";
import type { LearningHistory } from "./learningStorage";
import { isServiceReady } from "./LabLayout";

interface ModuleListProps {
  modules: ModuleEntry[];
  history: LearningHistory;
  onSave: (id: string) => void;
}

function ModuleRow({ module, saved, onSave }: { module: ModuleEntry; saved: boolean; onSave: () => void }) {
  return <article className="module-row">
    <div className="module-row-icon"><Icon name="lab" size={23} /></div>
    <div className="module-row-copy"><h3>{t(module.titleKey)}</h3><p>{t(module.descriptionKey)}</p></div>
    <div className="module-row-actions">
      <button type="button" className={saved ? "icon-button is-saved" : "icon-button"} aria-pressed={saved}
        aria-label={t(saved ? "library.removeSaved" : "library.addSaved")} onClick={onSave}><Icon name="bookmark" /></button>
      {module.ready ? <a className="btn btn-primary" href={`#/module/${module.id}`}>{t("home.openModule")} <Icon name="arrow" size={17} /></a>
        : <span className="muted-line">{t("library.notReady")}</span>}
    </div>
  </article>;
}

export function Dashboard({ modules, history, onSave, loading, error }: ModuleListProps & { loading: boolean; error: string | null }) {
  const featured = modules.find((module) => module.ready);
  const recent = history.recent.map((id) => modules.find((module) => module.id === id)).filter((m): m is ModuleEntry => !!m);
  return <main>
    <div className="page-heading"><div><p className="eyebrow">{t("dashboard.eyebrow")}</p>
      <h1>{t("nav.dashboard")}</h1><p>{t("dashboard.subtitle")}</p></div></div>
    {loading && <p role="status">{t("app.loading")}</p>}
    {error && <p className="notice-banner" role="alert">{t("home.loadError")}</p>}
    {featured && <section className="feature-card">
      <div className="feature-copy"><span className="feature-label"><Icon name="lab" size={16} />{t("dashboard.featured")}</span>
        <h2>{t(featured.titleKey)}</h2><p>{t(featured.descriptionKey)}</p>
        <div className="feature-actions"><a className="btn btn-primary" href={`#/module/${featured.id}`}>{t("home.openModule")} <Icon name="arrow" size={17} /></a>
          <button type="button" className="btn btn-secondary" aria-pressed={history.saved.includes(featured.id)}
            onClick={() => onSave(featured.id)}><Icon name="bookmark" size={17} />{t(history.saved.includes(featured.id) ? "library.saved" : "library.save")}</button></div>
      </div>
      <div className="feature-art">{featured.id === "pendulum" ? <PendulumIllustration /> : <Icon name="lab" size={64} />}</div>
    </section>}
    <div className="dashboard-grid">
      <section className="content-section"><div className="section-heading"><h2>{t("dashboard.recent")}</h2>
        <a className="text-link" href="#/modules">{t("dashboard.allModules")} <Icon name="arrow" size={16} /></a></div>
        {recent.length ? <div className="row-list">{recent.map((module) => <ModuleRow key={module.id} module={module}
          saved={history.saved.includes(module.id)} onSave={() => onSave(module.id)} />)}</div>
          : <div className="empty-card"><Icon name="clock" size={22} /><div><strong>{t("dashboard.noRecent")}</strong><p>{t("dashboard.noRecentHint")}</p></div></div>}
      </section>
      <section className="content-section"><div className="section-heading"><h2>{t("dashboard.getStarted")}</h2></div>
        <a className="guide-card" href="#/guide"><span className="module-row-icon"><Icon name="guide" size={22} /></span>
          <span><strong>{t("dashboard.guideTitle")}</strong><small>{t("dashboard.guideHint")}</small></span><Icon name="arrow" size={18} /></a>
      </section>
    </div>
  </main>;
}

export function Library({ modules, history, onSave, savedOnly, loading, error }: ModuleListProps & {
  savedOnly: boolean; loading: boolean; error: string | null;
}) {
  const [query, setQuery] = useState("");
  const available = savedOnly ? modules.filter((m) => history.saved.includes(m.id)) : modules;
  const filtered = available.filter((m) => `${t(m.titleKey)} ${t(m.descriptionKey)}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <main><div className="page-heading"><div><p className="eyebrow">{t("nav.learning")}</p>
    <h1>{t(savedOnly ? "nav.saved" : "nav.modules")}</h1><p>{t(savedOnly ? "library.savedHint" : "library.hint")}</p></div></div>
    {!savedOnly && <label className="search-box"><Icon name="search" size={19} />
      <span className="sr-only">{t("library.search")}</span>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("library.search")} type="search" /></label>}
    {loading ? <p role="status">{t("app.loading")}</p> : error ? <p className="notice-banner" role="alert">{t("home.loadError")}</p>
      : filtered.length ? <div className="row-list">{filtered.map((module) => <ModuleRow key={module.id}
        module={module} saved={history.saved.includes(module.id)} onSave={() => onSave(module.id)} />)}</div>
      : <div className="empty-card"><Icon name={savedOnly ? "saved" : "search"} /><div><strong>
        {t(savedOnly ? "library.noSaved" : "library.noResults")}</strong>
        {savedOnly && <p><a className="text-link" href="#/modules">{t("dashboard.allModules")}</a></p>}</div></div>}
  </main>;
}

export function Guide() {
  const sections = [
    { icon: "screen" as const, title: "guide.screen", text: "guide.screenText" },
    { icon: "hand" as const, title: "guide.gestures", text: "guide.gesturesText" },
    { icon: "mic" as const, title: "guide.voice", text: "guide.voiceText" },
    { icon: "lab" as const, title: "guide.hologram", text: "guide.hologramText" },
  ];
  return <main><div className="page-heading"><div><p className="eyebrow">{t("nav.learning")}</p>
    <h1>{t("nav.guide")}</h1><p>{t("guide.subtitle")}</p></div></div>
    <div className="guide-grid">{sections.map((section) => <section className="guide-detail" key={section.title}>
      <span className="module-row-icon"><Icon name={section.icon} /></span><h2>{t(section.title)}</h2><p>{t(section.text)}</p>
    </section>)}</div>
    <p className="setup-link-row"><a className="btn btn-secondary" href="#/hologram-setup">
      {t("setup.title")} <Icon name="arrow" size={17} /></a></p>
    <a className="btn btn-primary" href="#/modules">{t("dashboard.allModules")} <Icon name="arrow" size={17} /></a>
  </main>;
}

export function ServiceStatus({ health, checking, onRefresh }: {
  health: HealthResponse | null; checking: boolean; onRefresh: () => void;
}) {
  const services = health ? [
    { label: t("app.speechInput"), ready: health.whisper_ready },
    { label: t("app.speechOutput"), ready: health.kokoro_ready },
    { label: health.ollama_model, ready: health.ollama_reachable && health.ollama_model_installed },
    ...(health.fastrtc_enabled ? [{ label: "FastRTC", ready: health.fastrtc_mounted }] : []),
  ] : [];
  return <main><div className="page-heading"><div><p className="eyebrow">{t("app.localLab")}</p>
    <h1>{t("nav.status")}</h1><p>{t("status.subtitle")}</p></div>
    <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={checking}>
      {t(checking ? "app.loading" : "status.refresh")}</button></div>
    <div className="status-summary"><span className={isServiceReady(health) ? "status-dot ready" : "status-dot"} />
      <strong>{t(!health ? "status.unreachable" : isServiceReady(health) ? "status.ready" : "status.partial")}</strong></div>
    {services.length > 0 && <div className="row-list">{services.map((service) => <div className="service-row" key={service.label}>
      <span>{service.label}</span><span className={service.ready ? "state-ready" : "state-wait"}>{t(service.ready ? "status.available" : "status.notReady")}</span>
    </div>)}</div>}
    {!health && <p className="muted-line">{t("status.startHint")}</p>}
  </main>;
}
