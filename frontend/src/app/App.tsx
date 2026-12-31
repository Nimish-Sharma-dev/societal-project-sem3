import { useCallback, useEffect, useState } from "react";
import { t } from "../locales";
import { fetchHealth, fetchModules } from "../services/api";
import type { HealthResponse, ModuleEntry } from "../types/module";
import { LabLayout } from "./LabLayout";
import { LandingPage } from "./LandingPage";
import { HologramSetup } from "./HologramSetup";
import { AboutPage, ProgressPage } from "./ProjectPages";
import { Dashboard, Guide, Library, ServiceStatus } from "./LearningPages";
import { ModulePage } from "./ModulePage";
import { parseRoute, type Route } from "./navigation";
import { readHistory, recordVisit, toggleSaved, writeHistory } from "./learningStorage";

export function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [history, setHistory] = useState(readHistory);

  useEffect(() => {
    const onHashChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const refreshHealth = useCallback(async () => {
    setChecking(true);
    try { setHealth(await fetchHealth()); } catch { setHealth(null); } finally { setChecking(false); }
  }, []);

  useEffect(() => {
    let active = true;
    fetchModules().then((list) => {
      if (active) { setModules(list); setLoading(false); }
    }).catch((err) => {
      if (active) { setError(String(err)); setLoading(false); }
    });
    void refreshHealth();
    return () => { active = false; };
  }, [refreshHealth]);

  useEffect(() => { writeHistory(history); }, [history]);
  const selected = route.page === "module" ? modules.find((m) => m.id === route.moduleId && m.ready) : undefined;
  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId) setHistory((previous) => recordVisit(previous, selectedId));
  }, [selectedId]);

  const onSave = (id: string) => setHistory((previous) => toggleSaved(previous, id));
  const listProps = { modules, history, onSave, loading, error };
  if (route.page === "landing") return <LandingPage />;
  let content;
  switch (route.page) {
    case "modules": content = <Library {...listProps} savedOnly={false} key="modules" />; break;
    case "saved": content = <Library {...listProps} savedOnly key="saved" />; break;
    case "guide": content = <Guide />; break;
    case "hologram-setup": content = <HologramSetup moduleId={route.moduleId} />; break;
    case "about": content = <AboutPage />; break;
    case "progress": content = <ProgressPage modules={modules} history={history} loading={loading} error={error} />; break;
    case "status": content = <ServiceStatus health={health} checking={checking} onRefresh={() => void refreshHealth()} />; break;
    case "module":
      content = selected ? <ModulePage key={selected.id} module={selected} onBackHome={() => { window.location.hash = "#/modules"; }} />
        : <main><p role="status">{t(loading ? "app.loading" : "errors.moduleNotFound")}</p>
          <a className="btn btn-primary" href="#/modules">{t("dashboard.allModules")}</a></main>;
      break;
    default: content = <Dashboard {...listProps} />;
  }
  return <LabLayout route={route} health={health}>{content}</LabLayout>;
}
