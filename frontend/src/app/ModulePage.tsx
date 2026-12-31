import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ControlStore } from "../controls/controlStore";
import { HandTracker, type TrackerErrorCode } from "../gestures/HandTracker";
import type { GestureKind } from "../gestures/gestureClassifier";
import { t } from "../locales";
import type { ControlAction, ModuleEntry, ViewerMode } from "../types/module";
import { ModuleViewer } from "../viewer/ModuleViewer";
import { ControlPad } from "./ControlPad";
import { VoicePanel } from "./VoicePanel";
import { routeHash } from "./navigation";

interface ModulePageProps {
  module: ModuleEntry;
  onBackHome: () => void;
}

export function ModulePage({ module, onBackHome }: ModulePageProps) {
  const controlStore = useMemo(() => new ControlStore(), [module.id]);
  const [controlState, setControlState] = useState(() => controlStore.getState());
  const [mode, setMode] = useState<ViewerMode>(module.defaultMode || "screen");
  const [verticalFlip, setVerticalFlip] = useState<boolean>(true);
  const [gesturesEnabled, setGesturesEnabled] = useState<boolean>(false);
  const [gestureStatus, setGestureStatus] = useState<GestureKind | "idle" | "starting">("idle");
  const [gestureError, setGestureError] = useState<TrackerErrorCode | null>(null);
  const [panelOpen, setPanelOpen] = useState<boolean>(true);
  const [telemetry, setTelemetry] = useState<{ angleDeg: number; periodSec: number } | null>(null);

  const trackerRef = useRef<HandTracker | null>(null);

  useEffect(() => {
    const unsubscribe = controlStore.subscribe(setControlState);
    return unsubscribe;
  }, [controlStore]);

  const stopTracker = useCallback(() => {
    trackerRef.current?.dispose();
    trackerRef.current = null;
    setGesturesEnabled(false);
    setGestureStatus("idle");
  }, []);

  // Cleanup hand tracker completely when unmounting.
  useLayoutEffect(() => {
    return () => {
      trackerRef.current?.dispose();
      trackerRef.current = null;
    };
  }, []);

  // Hard invariant: hologram mode NEVER allows active hand tracking or camera access.
  useLayoutEffect(() => {
    if (mode === "hologram") {
      stopTracker();
      setGestureError(null);
    } else {
      setPanelOpen(true);
    }
  }, [mode, stopTracker]);

  const handleAction = useCallback(
    (action: ControlAction) => {
      controlStore.dispatch(action);
    },
    [controlStore],
  );

  const toggleGestures = () => {
    if (mode === "hologram") return;
    setGestureError(null);

    if (gesturesEnabled) {
      stopTracker();
      return;
    }

    if (!trackerRef.current) {
      trackerRef.current = new HandTracker({
        onGesture: (output) => {
          if (output.shouldStop) {
            controlStore.dispatch("stop");
          }
          if (output.rotationDeltaY !== 0) {
            controlStore.applyRotationDelta(output.rotationDeltaY);
          }
          if (output.zoomFactor !== 1) {
            controlStore.applyZoomFactor(output.zoomFactor);
          }
        },
        onStatus: setGestureStatus,
        onError: (code) => {
          setGestureError(code);
          setGesturesEnabled(false);
          setGestureStatus("idle");
        },
      });
    }

    setGesturesEnabled(true);
    void trackerRef.current.start();
  };

  // Optional keyboard fallback for quick laptop testing.
  useLayoutEffect(() => {
    if (mode !== "screen") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      switch (e.key) {
        case "ArrowLeft":
          controlStore.dispatch("rotateLeft");
          break;
        case "ArrowRight":
          controlStore.dispatch("rotateRight");
          break;
        case "+":
        case "=":
          controlStore.dispatch("zoomIn");
          break;
        case "-":
          controlStore.dispatch("zoomOut");
          break;
        case " ":
          e.preventDefault();
          controlStore.dispatch(controlStore.getState().isRunning ? "stop" : "start");
          break;
        case "r":
        case "R":
          controlStore.dispatch("reset");
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [controlStore, mode]);

  const gestureStatusText = (() => {
    if (mode === "hologram") return t("gestures.disabledInHologram");
    if (gestureError) return t(`gestures.${gestureError}`);
    if (!gesturesEnabled) return t("modes.screenHint");
    switch (gestureStatus) {
      case "starting":
        return t("gestures.starting");
      case "pinchStop":
        return t("gestures.pinchStop");
      case "palmRotate":
        return t("gestures.palmRotate");
      case "twoHandZoom":
        return t("gestures.twoHandZoom");
      default:
        return t("gestures.noHands");
    }
  })();

  return (
    <div className={`module-shell ${mode === "hologram" ? "hologram-active" : ""}`}>
      <header className={`module-topbar ${mode === "hologram" ? "topbar-minimal" : ""}`}>
        <div className="topbar-left">
          <button type="button" className="btn btn-small" onClick={onBackHome}>
            ← {t("app.backHome")}
          </button>
          <span className="topbar-title">{t(module.titleKey)}</span>
        </div>

        <div className="topbar-controls">
          <div className="mode-switch" role="group" aria-label={t("modes.screen")}>
            <button
              type="button"
              className={`btn btn-small ${mode === "screen" ? "btn-active" : ""}`}
              onClick={() => setMode("screen")}
            >
              {t("modes.screen")}
            </button>
            <button
              type="button"
              className={`btn btn-small ${mode === "hologram" ? "btn-active" : ""}`}
              onClick={() => setMode("hologram")}
            >
              {t("modes.hologram")}
            </button>
          </div>

          {mode === "hologram" ? (
            <button
              type="button"
              className={`btn btn-small ${verticalFlip ? "btn-active" : ""}`}
              onClick={() => setVerticalFlip((v) => !v)}
            >
              {verticalFlip ? t("modes.flipOn") : t("modes.flipOff")}
            </button>
          ) : (
            <button
              type="button"
              className={`btn btn-small ${gesturesEnabled ? "btn-active" : ""}`}
              onClick={toggleGestures}
            >
              {gesturesEnabled ? t("gestures.toggleOn") : t("gestures.toggleOff")}
            </button>
          )}

          {mode === "screen" && <a className="btn btn-small" href={routeHash({ page: "hologram-setup", moduleId: module.id })}>{t("setup.title")}</a>}

          {mode === "hologram" ? (
            <VoicePanel moduleId={module.id} onAction={handleAction} compact />
          ) : (
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setPanelOpen((v) => !v)}
            >
              {panelOpen ? t("modes.hideControls") : t("modes.showControls")}
            </button>
          )}
        </div>
      </header>

      <div className="workspace-layout">
        <div className="stage-column">
          <ModuleViewer
            module={module}
            controlStore={controlStore}
            mode={mode}
            verticalFlip={verticalFlip}
            onTelemetry={setTelemetry}
          />
          {mode === "screen" && telemetry && (
            <div className="telemetry-strip" aria-live="off">
              <span>
                {t("controls.angleLabel")}: <strong>{telemetry.angleDeg.toFixed(1)}°</strong>
              </span>
              <span>
                {t("controls.periodLabel")}: <strong>{telemetry.periodSec.toFixed(2)} s</strong>
              </span>
            </div>
          )}
        </div>

        {panelOpen && mode === "screen" && (
          <aside className="side-panel">
            <p className="mode-hint">{gestureStatusText}</p>
            <VoicePanel moduleId={module.id} onAction={handleAction} />
            <ControlPad
              isRunning={controlState.isRunning}
              lastAction={controlState.lastAction}
              onAction={handleAction}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
