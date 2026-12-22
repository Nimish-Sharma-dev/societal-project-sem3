import { t } from "../locales";
import type { HealthResponse, ModuleEntry } from "../types/module";

interface HomePageProps {
  modules: ModuleEntry[];
  loading: boolean;
  error: string | null;
  health: HealthResponse | null;
  onSelectModule: (moduleId: string) => void;
}

export function HomePage({ modules, loading, error, health, onSelectModule }: HomePageProps) {
  const unavailable = health && [
    !health.whisper_ready && t("app.speechInput"),
    !health.kokoro_ready && t("app.speechOutput"),
    (!health.ollama_reachable || !health.ollama_model_installed) && health.ollama_model,
    health.fastrtc_enabled && !health.fastrtc_mounted && "FastRTC",
  ].filter(Boolean).join(", ");
  const healthLabel = !health
    ? t("app.localServiceOffline")
    : health.status === "ok"
      ? `${t("app.localServiceOnline")} (${health.ollama_model})`
      : `${t("app.localServiceDegraded")} (${unavailable || t("home.heading")})`;
  const healthClass = !health ? "pill-warn" : health.status === "ok" ? "pill-ok" : "pill-warn";

  return (
    <main className="home-shell">
      <header className="home-header">
        <div>
          <h1>{t("app.title")}</h1>
          <p className="home-subtitle">{t("app.subtitle")}</p>
          <p className="muted-line">{t("app.offlineNote")}</p>
        </div>
        <span className={`pill ${healthClass}`}>{healthLabel}</span>
      </header>

      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="section-title">
          {t("home.heading")}
        </h2>

        {loading && <p className="muted-line">{t("app.loading")}</p>}
        {error && (
          <div className="notice-banner" role="alert">
            {t("home.loadError")}
          </div>
        )}
        {!loading && !error && modules.length === 0 && <p className="muted-line">{t("home.empty")}</p>}

        <div className="module-grid">
          {modules.map((mod) => (
            <article key={mod.id} className="module-card">
              <div className="module-badges">
                <span className="pill pill-accent">{t("home.hologramBadge")}</span>
                {mod.usesMechanics && <span className="pill pill-ok">{t("home.mechanicsBadge")}</span>}
                <span className="pill">{t("home.voiceBadge")}</span>
              </div>
              <h3>{t(mod.titleKey)}</h3>
              <p className="module-description">{t(mod.descriptionKey)}</p>
              <button
                type="button"
                className="btn btn-primary module-open-btn"
                onClick={() => onSelectModule(mod.id)}
              >
                {t("home.openModule")}
              </button>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
