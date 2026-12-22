import { t } from "../locales";
import type { ControlAction } from "../types/module";

interface ControlPadProps {
  isRunning: boolean;
  lastAction: ControlAction | null;
  onAction: (action: ControlAction) => void;
}

const ACTION_KEYS: Array<{ action: ControlAction; labelKey: string }> = [
  { action: "rotateLeft", labelKey: "controls.rotateLeft" },
  { action: "rotateRight", labelKey: "controls.rotateRight" },
  { action: "zoomIn", labelKey: "controls.zoomIn" },
  { action: "zoomOut", labelKey: "controls.zoomOut" },
  { action: "stop", labelKey: "controls.stop" },
  { action: "start", labelKey: "controls.start" },
  { action: "reset", labelKey: "controls.reset" },
];

export function ControlPad({ isRunning, lastAction, onAction }: ControlPadProps) {
  return (
    <section className="panel-section" aria-label={t("controls.heading")}>
      <div className="section-header">
        <h2>{t("controls.heading")}</h2>
        <span className={`pill ${isRunning ? "pill-ok" : "pill-warn"}`}>
          {isRunning ? t("controls.running") : t("controls.stopped")}
        </span>
      </div>
      <div className="control-grid">
        {ACTION_KEYS.map(({ action, labelKey }) => (
          <button
            key={action}
            type="button"
            className={`btn btn-control ${action === "stop" || action === "reset" ? "btn-secondary" : ""}`}
            onClick={() => onAction(action)}
          >
            {t(labelKey)}
          </button>
        ))}
      </div>
      {lastAction && (
        <p className="muted-line">
          {t("controls.lastActionPrefix")} <strong>{t(`controls.${lastAction}`)}</strong>
        </p>
      )}
    </section>
  );
}
