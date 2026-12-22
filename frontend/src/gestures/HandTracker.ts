import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { GestureStateMachine, type GestureKind, type GestureOutput } from "./gestureClassifier";

export type TrackerErrorCode = "unsupported" | "denied" | "assetMissing";

export interface HandTrackerCallbacks {
  onGesture: (output: GestureOutput) => void;
  onStatus: (kind: GestureKind | "idle" | "starting") => void;
  onError: (code: TrackerErrorCode, detail?: string) => void;
}

/**
 * Offscreen MediaPipe hand tracker for screen mode.
 * Never mounts or reveals the camera video element in the visible UI.
 * Loads WASM and hand_landmarker.task strictly from local /mediapipe/ assets (no CDN calls).
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private running = false;
  private lastVideoTime = -1;
  private readonly stateMachine = new GestureStateMachine();
  private readonly callbacks: HandTrackerCallbacks;

  constructor(callbacks: HandTrackerCallbacks) {
    this.callbacks = callbacks;
  }

  async start(): Promise<boolean> {
    if (this.running) return true;

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onError("unsupported");
      return false;
    }

    this.callbacks.onStatus("starting");

    try {
      // Load local WASM + model bundle before opening the camera so missing offline assets fail clearly.
      if (!this.landmarker) {
        const modelCheck = await fetch("/mediapipe/hand_landmarker.task", { method: "HEAD" });
        if (!modelCheck.ok) {
          this.callbacks.onError("assetMissing");
          return false;
        }
        const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "/mediapipe/hand_landmarker.task",
          },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }
    } catch (err) {
      this.callbacks.onError("assetMissing", err instanceof Error ? err.message : String(err));
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
    } catch (err) {
      this.callbacks.onError("denied", err instanceof Error ? err.message : String(err));
      return false;
    }

    // Offscreen detached video element — NEVER appended to the visible DOM.
    const video = document.createElement("video");
    video.playsInline = true;
    video.muted = true;
    video.srcObject = this.stream;
    await video.play();

    this.video = video;
    this.running = true;
    this.lastVideoTime = -1;
    this.stateMachine.reset();
    this.callbacks.onStatus("idle");
    this.loop();
    return true;
  }

  private loop = (): void => {
    if (!this.running || !this.video || !this.landmarker) return;

    const nowMs = performance.now();
    if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const result = this.landmarker.detectForVideo(this.video, nowMs);
      const output = this.stateMachine.update(result.landmarks ?? []);
      this.callbacks.onGesture(output);
      this.callbacks.onStatus(output.kind === "none" ? "idle" : output.kind);
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stateMachine.reset();
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video = null;
    }
    this.callbacks.onStatus("idle");
  }

  dispose(): void {
    this.stop();
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
