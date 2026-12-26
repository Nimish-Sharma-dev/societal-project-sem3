import { t } from "../locales";
import type { ModuleEntry } from "../types/module";
import { Icon } from "./Icons";
import type { LearningHistory } from "./learningStorage";
import { routeHash } from "./navigation";

export function AboutPage() {
  const topics = [
    { icon: "lab" as const, title: "about.project", text: "about.projectText" },
    { icon: "screen" as const, title: "about.explore", text: "about.exploreText" },
    { icon: "mic" as const, title: "about.local", text: "about.localText" },
    { icon: "hand" as const, title: "about.reflection", text: "about.reflectionText" },
  ];
  return <main>
    <div className="page-heading"><div><p className="eyebrow">{t("app.title")}</p>
      <h1>{t("nav.about")}</h1><p>{t("about.subtitle")}</p></div></div>
    <div className="guide-grid">{topics.map(({ icon, title, text }) =>
      <section className="guide-detail" key={title}>
        <span className="module-row-icon"><Icon name={icon} /></span>
        <h2>{t(title)}</h2><p>{t(text)}</p>
      </section>)}</div>
    <div className="feature-actions">
      <a className="btn btn-primary" href={routeHash({ page: "dashboard" })}>{t("landing.openDashboard")} <Icon name="arrow" size={17} /></a>
      <a className="btn btn-secondary" href={routeHash({ page: "guide" })}>{t("nav.guide")}</a>
    </div>
  </main>;
}

export function ProgressPage({ modules, history, loading, error }: {
  modules: ModuleEntry[]; history: LearningHistory; loading: boolean; error: string | null;
}) {
  const recent = history.recent.flatMap((id) => {
    const module = modules.find((entry) => entry.id === id && entry.ready);
    return module ? [module] : [];
  });
  const savedCount = modules.filter((module) => history.saved.includes(module.id)).length;
  return <main>
    <div className="page-heading"><div><p className="eyebrow">{t("nav.learning")}</p>
      <h1>{t("nav.progress")}</h1><p>{t("progress.subtitle")}</p></div></div>
    {loading ? <p role="status">{t("app.loading")}</p> : error ?
      <p className="notice-banner" role="alert">{t("home.loadError")}</p> : <>
      <div className="progress-stats">
        <section className="guide-detail"><span className="module-row-icon"><Icon name="clock" /></span>
          <h2>{t("progress.recentCount")}</h2><strong className="progress-number">{recent.length}</strong></section>
        <section className="guide-detail"><span className="module-row-icon"><Icon name="saved" /></span>
          <h2>{t("progress.savedCount")}</h2><strong className="progress-number">{savedCount}</strong></section>
      </div>
      <section className="content-section">
        <div className="section-heading"><h2>{t("dashboard.recent")}</h2>
          <a className="text-link" href={routeHash({ page: "modules" })}>{t("dashboard.allModules")} <Icon name="arrow" size={16} /></a></div>
        {recent.length ? <div className="row-list">{recent.map((module) => <article className="module-row" key={module.id}>
          <span className="module-row-icon"><Icon name="lab" /></span>
          <div className="module-row-copy"><h3>{t(module.titleKey)}</h3><p>{t(module.descriptionKey)}</p></div>
          <a className="btn btn-primary" href={routeHash({ page: "module", moduleId: module.id })}>{t("home.openModule")} <Icon name="arrow" size={17} /></a>
        </article>)}</div> : <div className="empty-card"><Icon name="clock" /><div>
          <strong>{t("dashboard.noRecent")}</strong><p>{t("dashboard.noRecentHint")}</p></div></div>}
      </section>
    </>}
  </main>;
}
