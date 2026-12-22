import { useEffect, useState } from "react";
import { t } from "../locales";
import { fetchHealth, fetchModules } from "../services/api";
import type { HealthResponse, ModuleEntry } from "../types/module";
import { HomePage } from "./HomePage";
import { ModulePage } from "./ModulePage";

function parseRouteModuleId(): string | null {
  const hash = window.location.hash || "";
  const match = hash.match(/^#\/module\/([a-zA-Z0-9_-]+)$/);
  return match ? match[1] : null;
}

export function App() {
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [activeId, setActiveId] = useState<string | null>(() => parseRouteModuleId());

  useEffect(() => {
    const onHashChange = () => setActiveId(parseRouteModuleId());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    fetchModules()
      .then((list) => {
        if (!active) return;
        setModules(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    fetchHealth()
      .then((h) => {
        if (active) setHealth(h);
      })
      .catch(() => {
        if (active) setHealth(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const openModule = (id: string) => {
    window.location.hash = `#/module/${id}`;
    setActiveId(id);
  };

  const goHome = () => {
    window.location.hash = "#/";
    setActiveId(null);
  };

  if (activeId) {
    const selected = modules.find((m) => m.id === activeId);
    if (selected) {
      return <ModulePage module={selected} onBackHome={goHome} />;
    }
    if (!loading) {
      return (
        <main className="home-shell">
          <div className="notice-banner" role="alert">
            {t("errors.moduleNotFound")}
          </div>
          <button type="button" className="btn btn-primary" onClick={goHome}>
            {t("app.backHome")}
          </button>
        </main>
      );
    }
  }

  return (
    <HomePage
      modules={modules}
      loading={loading}
      error={error}
      health={health}
      onSelectModule={openModule}
    />
  );
}
