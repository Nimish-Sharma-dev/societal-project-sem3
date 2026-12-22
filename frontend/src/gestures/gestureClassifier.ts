/**
 * Original gesture classification and smoothing logic for screen mode.
 * Inputs are plain 3D hand landmark arrays (21 MediaPipe landmarks per hand)
 * so this module is pure and unit-testable without a webcam or DOM.
 *
 * Supported screen-mode gestures:
 *   - Pinch (thumb tip #4 near index tip #8): stops motion.
 *   - Single open palm movement: rotates the 3D model smoothly.
 *   - Two hands moving apart / together: zooms the 3D model in / out.
 */

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export type GestureKind = "none" | "pinchStop" | "palmRotate" | "twoHandZoom";

export interface GestureOutput {
  kind: GestureKind;
  shouldStop: boolean;
  rotationDeltaY: number;
  zoomFactor: number;
}

const THUMB_TIP = 4;
const INDEX_MCP = 5;
const INDEX_PIP = 6;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const MIDDLE_PIP = 10;
const MIDDLE_TIP = 12;
const RING_PIP = 14;
const RING_TIP = 16;
const PINKY_MCP = 17;
const PINKY_PIP = 18;
const PINKY_TIP = 20;
const WRIST = 0;

function dist2D(a: HandLandmark, b: HandLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function palmSize(landmarks: HandLandmark[]): number {
  const d1 = dist2D(landmarks[WRIST], landmarks[MIDDLE_MCP]);
  const d2 = dist2D(landmarks[INDEX_MCP], landmarks[PINKY_MCP]);
  return Math.max(d1, d2, 0.05);
}

function palmCenter(landmarks: HandLandmark[]): { x: number; y: number } {
  const pts = [landmarks[WRIST], landmarks[INDEX_MCP], landmarks[MIDDLE_MCP], landmarks[PINKY_MCP]];
  return {
    x: pts.reduce((sum, p) => sum + p.x, 0) / pts.length,
    y: pts.reduce((sum, p) => sum + p.y, 0) / pts.length,
  };
}

export function isPinchGesture(landmarks: HandLandmark[]): boolean {
  if (landmarks.length < 21) return false;
  const scale = palmSize(landmarks);
  const pinchDistance = dist2D(landmarks[THUMB_TIP], landmarks[INDEX_TIP]);
  return pinchDistance / scale < 0.36;
}

export function isOpenPalmGesture(landmarks: HandLandmark[]): boolean {
  if (landmarks.length < 21) return false;
  if (isPinchGesture(landmarks)) return false;
  const wrist = landmarks[WRIST];
  const fingersExtended = [
    [INDEX_PIP, INDEX_TIP],
    [MIDDLE_PIP, MIDDLE_TIP],
    [RING_PIP, RING_TIP],
    [PINKY_PIP, PINKY_TIP],
  ].filter(([pipIdx, tipIdx]) => dist2D(wrist, landmarks[tipIdx]) > dist2D(wrist, landmarks[pipIdx]) * 1.1).length;
  return fingersExtended >= 3;
}

/** Stateful smoother converting per-frame hand landmarks into clean viewer control deltas. */
export class GestureStateMachine {
  private prevPalmX: number | null = null;
  private smoothedPalmX: number | null = null;
  private prevTwoHandDist: number | null = null;
  private smoothedTwoHandDist: number | null = null;
  private pinchActive = false;

  private readonly alpha = 0.35;
  private readonly rotateGain = 4.2;
  private readonly rotateDeadzone = 0.004;
  private readonly zoomDeadzone = 0.008;

  reset(): void {
    this.prevPalmX = null;
    this.smoothedPalmX = null;
    this.prevTwoHandDist = null;
    this.smoothedTwoHandDist = null;
    this.pinchActive = false;
  }

  update(hands: HandLandmark[][]): GestureOutput {
    const empty: GestureOutput = {
      kind: "none",
      shouldStop: false,
      rotationDeltaY: 0,
      zoomFactor: 1,
    };

    if (!hands || hands.length === 0) {
      this.reset();
      return empty;
    }

    // Any clear pinch stops motion immediately (edge-triggered so start button can resume).
    const pinching = hands.some((h) => isPinchGesture(h));
    if (pinching) {
      const triggeredNow = !this.pinchActive;
      this.pinchActive = true;
      this.prevPalmX = null;
      this.smoothedPalmX = null;
      this.prevTwoHandDist = null;
      this.smoothedTwoHandDist = null;
      return {
        kind: "pinchStop",
        shouldStop: triggeredNow,
        rotationDeltaY: 0,
        zoomFactor: 1,
      };
    }
    this.pinchActive = false;

    // Two hands -> moving apart zooms in, moving together zooms out.
    if (hands.length >= 2) {
      const c0 = palmCenter(hands[0]);
      const c1 = palmCenter(hands[1]);
      const rawDist = Math.hypot(c0.x - c1.x, c0.y - c1.y);
      this.smoothedTwoHandDist =
        this.smoothedTwoHandDist === null
          ? rawDist
          : this.alpha * rawDist + (1 - this.alpha) * this.smoothedTwoHandDist;

      let zoomFactor = 1;
      if (this.prevTwoHandDist !== null && this.prevTwoHandDist > 0.04) {
        const delta = this.smoothedTwoHandDist - this.prevTwoHandDist;
        if (Math.abs(delta) > this.zoomDeadzone) {
          zoomFactor = Math.min(1.18, Math.max(0.84, this.smoothedTwoHandDist / this.prevTwoHandDist));
        }
      }
      this.prevTwoHandDist = this.smoothedTwoHandDist;
      this.prevPalmX = null;
      this.smoothedPalmX = null;
      return {
        kind: "twoHandZoom",
        shouldStop: false,
        rotationDeltaY: 0,
        zoomFactor,
      };
    }

    // Single hand open palm -> horizontal movement rotates the model.
    this.prevTwoHandDist = null;
    this.smoothedTwoHandDist = null;

    const hand = hands[0];
    if (isOpenPalmGesture(hand)) {
      const center = palmCenter(hand);
      this.smoothedPalmX =
        this.smoothedPalmX === null
          ? center.x
          : this.alpha * center.x + (1 - this.alpha) * this.smoothedPalmX;

      let rotationDeltaY = 0;
      if (this.prevPalmX !== null) {
        // Negative sign compensates for unmirrored webcam coordinates feeling inverted.
        const dx = this.prevPalmX - this.smoothedPalmX;
        if (Math.abs(dx) > this.rotateDeadzone) {
          rotationDeltaY = dx * this.rotateGain;
        }
      }
      this.prevPalmX = this.smoothedPalmX;
      return {
        kind: "palmRotate",
        shouldStop: false,
        rotationDeltaY,
        zoomFactor: 1,
      };
    }

    this.prevPalmX = null;
    this.smoothedPalmX = null;
    return empty;
  }
}
