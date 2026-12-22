import { describe, expect, it } from "vitest";
import {
  GestureStateMachine,
  isOpenPalmGesture,
  isPinchGesture,
  type HandLandmark,
} from "../src/gestures/gestureClassifier";

function makeOpenPalm(centerX = 0.5, centerY = 0.5): HandLandmark[] {
  const pts: HandLandmark[] = Array.from({ length: 21 }, () => ({ x: centerX, y: centerY, z: 0 }));
  pts[0] = { x: centerX, y: centerY + 0.16, z: 0 }; // wrist
  pts[4] = { x: centerX - 0.14, y: centerY + 0.04, z: 0 }; // thumb tip far from index
  pts[5] = { x: centerX - 0.05, y: centerY + 0.04, z: 0 };
  pts[6] = { x: centerX - 0.05, y: centerY - 0.02, z: 0 };
  pts[8] = { x: centerX - 0.05, y: centerY - 0.12, z: 0 };
  pts[9] = { x: centerX, y: centerY + 0.03, z: 0 };
  pts[10] = { x: centerX, y: centerY - 0.04, z: 0 };
  pts[12] = { x: centerX, y: centerY - 0.14, z: 0 };
  pts[14] = { x: centerX + 0.04, y: centerY - 0.03, z: 0 };
  pts[16] = { x: centerX + 0.04, y: centerY - 0.12, z: 0 };
  pts[17] = { x: centerX + 0.08, y: centerY + 0.05, z: 0 };
  pts[18] = { x: centerX + 0.08, y: centerY - 0.01, z: 0 };
  pts[20] = { x: centerX + 0.08, y: centerY - 0.09, z: 0 };
  return pts;
}

function makePinchHand(centerX = 0.5, centerY = 0.5): HandLandmark[] {
  const pts = makeOpenPalm(centerX, centerY);
  pts[4] = { x: centerX - 0.04, y: centerY - 0.08, z: 0 };
  pts[8] = { x: centerX - 0.03, y: centerY - 0.085, z: 0 };
  return pts;
}

describe("GestureStateMachine", () => {
  it("detects pinch and edge-triggers stop once until released", () => {
    const sm = new GestureStateMachine();
    const pinch = makePinchHand();
    expect(isPinchGesture(pinch)).toBe(true);

    const first = sm.update([pinch]);
    expect(first.kind).toBe("pinchStop");
    expect(first.shouldStop).toBe(true);

    const held = sm.update([pinch]);
    expect(held.kind).toBe("pinchStop");
    expect(held.shouldStop).toBe(false);

    sm.update([]);
    const again = sm.update([pinch]);
    expect(again.shouldStop).toBe(true);
  });

  it("rotates when a single open palm translates horizontally", () => {
    const sm = new GestureStateMachine();
    const h1 = makeOpenPalm(0.35, 0.5);
    expect(isOpenPalmGesture(h1)).toBe(true);
    sm.update([h1]);

    const h2 = makeOpenPalm(0.55, 0.5);
    const out = sm.update([h2]);
    expect(out.kind).toBe("palmRotate");
    expect(out.rotationDeltaY).not.toBe(0);
  });

  it("zooms in when two hands move apart and out when closer", () => {
    const sm = new GestureStateMachine();
    sm.update([makeOpenPalm(0.4, 0.5), makeOpenPalm(0.6, 0.5)]);
    const apart = sm.update([makeOpenPalm(0.2, 0.5), makeOpenPalm(0.8, 0.5)]);
    expect(apart.kind).toBe("twoHandZoom");
    expect(apart.zoomFactor).toBeGreaterThan(1.0);

    const closer = sm.update([makeOpenPalm(0.42, 0.5), makeOpenPalm(0.58, 0.5)]);
    expect(closer.zoomFactor).toBeLessThan(1.0);
  });

  it("clears state when hands disappear", () => {
    const sm = new GestureStateMachine();
    sm.update([makeOpenPalm(0.2, 0.5)]);
    const cleared = sm.update([]);
    expect(cleared.kind).toBe("none");
    expect(cleared.rotationDeltaY).toBe(0);
    expect(cleared.zoomFactor).toBe(1);
  });
});
