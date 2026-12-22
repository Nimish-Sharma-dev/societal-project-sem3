import { useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ControlStore } from "../controls/controlStore";
import { t } from "../locales";
import { DEFAULT_PENDULUM_PARAMS, PendulumSimulation } from "../modules/pendulumSimulation";
import type { ModuleEntry, ViewerMode } from "../types/module";
import { centerModelAtOrigin, computeFitCameraDistance, swingEnvelope } from "./centering";

interface ModuleViewerProps {
  module: ModuleEntry;
  controlStore: ControlStore;
  mode: ViewerMode;
  verticalFlip: boolean;
  onTelemetry?: (info: { angleDeg: number; periodSec: number }) => void;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        for (const value of Object.values(mat)) {
          if (value && typeof value === "object" && "dispose" in value && typeof value.dispose === "function") {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export function ModuleViewer({
  module,
  controlStore,
  mode,
  verticalFlip,
  onTelemetry,
}: ModuleViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorText, setErrorText] = useState<string>("");
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    setStatus("loading");
    setErrorText("");

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);
    camera.position.set(0, 0, 5);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    // High-contrast studio lighting for crisp Pepper's Ghost reflections on black.
    const ambient = new THREE.AmbientLight(0xdff8ff, 0.85);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.5, 4.5, 5.0);
    const rimLight = new THREE.DirectionalLight(0x55e8ff, 1.3);
    rimLight.position.set(-4.0, 2.0, -3.5);
    const fillLight = new THREE.PointLight(0xffd27d, 1.1, 14);
    fillLight.position.set(0, -1.5, 3.0);
    scene.add(ambient, keyLight, rimLight, fillLight);

    let pivotRoot: THREE.Group | null = null;
    let modelSize: THREE.Vector3 | null = null;
    let sweptSize: THREE.Vector3 | null = null;
    let pendulumPivotNode: THREE.Object3D | null = null;
    const simulation = module.id === "pendulum" && module.usesMechanics ? new PendulumSimulation() : null;
    let lastResetToken = controlStore.getState().resetToken;
    let smoothedRotY = controlStore.getState().rotationY;
    let smoothedRotX = controlStore.getState().rotationX;
    let smoothedScale = controlStore.getState().scale;

    const updateCameraFit = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      if (modelSize) {
        const restDistance = computeFitCameraDistance(modelSize, camera.fov, camera.aspect, 1.48);
        const dist = sweptSize
          ? Math.max(restDistance, computeFitCameraDistance(sweptSize, camera.fov, camera.aspect, 1.08))
          : restDistance;
        camera.position.set(0, 0, dist);
        camera.lookAt(0, 0, 0);
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const resizeObserver = new ResizeObserver(() => updateCameraFit());
    resizeObserver.observe(container);
    window.addEventListener("resize", updateCameraFit);

    const loader = new GLTFLoader();
    loader.load(
      module.model,
      (gltf) => {
        if (cancelled) {
          disposeObjectTree(gltf.scene);
          return;
        }
        try {
          const centered = centerModelAtOrigin(gltf.scene);
          pivotRoot = centered.pivotRoot;
          modelSize = centered.size;
          pendulumPivotNode = gltf.scene.getObjectByName("PendulumPivot") ?? null;

          if (simulation && pendulumPivotNode) {
            sweptSize = swingEnvelope(centered.size, pendulumPivotNode, DEFAULT_PENDULUM_PARAMS.initialAngleRad);
            pendulumPivotNode.rotation.z = simulation.getAngleRad();
          }

          scene.add(pivotRoot);
          updateCameraFit();
          setStatus("ready");
        } catch (err) {
          const code = err instanceof Error ? err.message : "";
          setErrorText(
            code === "EMPTY_MODEL_BOUNDS" ? t("viewer.emptyBoundsError") : t("viewer.modelError"),
          );
          setStatus("error");
        }
      },
      undefined,
      () => {
        if (!cancelled) {
          setErrorText(t("viewer.modelError"));
          setStatus("error");
        }
      },
    );

    let rafId = 0;
    let lastTime = performance.now();
    let telemetryTimer = 0;

    const animate = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(animate);

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const state = controlStore.getState();
      if (state.resetToken !== lastResetToken) {
        lastResetToken = state.resetToken;
        simulation?.reset();
        if (pendulumPivotNode && simulation) {
          pendulumPivotNode.rotation.z = simulation.getAngleRad();
        }
      }

      if (simulation && pendulumPivotNode) {
        if (state.isRunning) {
          const angle = simulation.step(dt);
          pendulumPivotNode.rotation.z = angle;
        }
        telemetryTimer += dt;
        if (telemetryTimer >= 0.12 && onTelemetryRef.current) {
          telemetryTimer = 0;
          onTelemetryRef.current({
            angleDeg: (simulation.getAngleRad() * 180) / Math.PI,
            periodSec: simulation.getIdealPeriodSeconds(),
          });
        }
      }

      if (pivotRoot) {
        const lerp = 1 - Math.exp(-dt * 12);
        smoothedRotY += (state.rotationY - smoothedRotY) * lerp;
        smoothedRotX += (state.rotationX - smoothedRotX) * lerp;
        smoothedScale += (state.scale - smoothedScale) * lerp;
        pivotRoot.rotation.set(smoothedRotX, smoothedRotY, 0);
        pivotRoot.scale.setScalar(smoothedScale);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateCameraFit);

      if (pivotRoot) {
        disposeObjectTree(pivotRoot);
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [module.id, module.model, module.usesMechanics, controlStore]);

  useLayoutEffect(() => {
    const canvas = containerRef.current?.querySelector("canvas");
    if (!canvas || mode !== "screen") return;
    // Lightweight touch/mouse drag fallback directly on canvas in screen mode.
    let pointerActive = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    const onPointerDown = (e: PointerEvent) => {
      pointerActive = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointerActive) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      controlStore.applyRotationDelta(dx * 0.008, dy * 0.005);
    };
    const onPointerUp = () => {
      pointerActive = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.07 : 1 / 1.07;
      controlStore.applyZoomFactor(factor);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [mode, module.id, module.model, module.usesMechanics, controlStore]);

  const flipClass = mode === "hologram" && verticalFlip ? "viewer-stage flipped" : "viewer-stage";

  return (
    <div
      className={`viewer-wrapper ${mode === "hologram" ? "mode-hologram" : "mode-screen"}`}
      data-mode={mode}
      data-flipped={mode === "hologram" && verticalFlip ? "true" : "false"}
    >
      <div ref={containerRef} className={flipClass} aria-label={t(module.titleKey)} />
      {status === "loading" && (
        <div className="viewer-overlay" role="status">
          {t("viewer.loadingModel")}
        </div>
      )}
      {status === "error" && (
        <div className="viewer-overlay viewer-error" role="alert">
          {errorText}
        </div>
      )}
    </div>
  );
}
