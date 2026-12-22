import { describe, expect, it } from "vitest";
import { CONTROL_LIMITS, ControlStore, createInitialControlState, reduceControlAction } from "../src/controls/controlStore";

describe("controlStore", () => {
  it("handles all seven direct actions consistently", () => {
    const store = new ControlStore();
    expect(store.getState().isRunning).toBe(true);

    store.dispatch("rotateLeft");
    expect(store.getState().rotationY).toBeCloseTo(-CONTROL_LIMITS.rotateStepRad);

    store.dispatch("rotateRight");
    expect(store.getState().rotationY).toBeCloseTo(0);

    store.dispatch("zoomIn");
    expect(store.getState().scale).toBeCloseTo(CONTROL_LIMITS.zoomStepFactor);

    store.dispatch("zoomOut");
    expect(store.getState().scale).toBeCloseTo(1.0);

    store.dispatch("stop");
    expect(store.getState().isRunning).toBe(false);

    store.dispatch("start");
    expect(store.getState().isRunning).toBe(true);

    store.dispatch("rotateLeft");
    store.dispatch("zoomIn");
    const prevResetToken = store.getState().resetToken;
    store.dispatch("reset");
    expect(store.getState().rotationY).toBe(CONTROL_LIMITS.defaultRotationY);
    expect(store.getState().scale).toBe(CONTROL_LIMITS.defaultScale);
    expect(store.getState().resetToken).toBe(prevResetToken + 1);
  });

  it("clamps zoom scale within limits", () => {
    let state = createInitialControlState();
    for (let i = 0; i < 30; i++) state = reduceControlAction(state, "zoomIn");
    expect(state.scale).toBe(CONTROL_LIMITS.maxScale);

    for (let i = 0; i < 40; i++) state = reduceControlAction(state, "zoomOut");
    expect(state.scale).toBe(CONTROL_LIMITS.minScale);
  });

  it("applies continuous gesture deltas safely and notifies subscribers", () => {
    const store = new ControlStore();
    let seen = 0;
    const unsub = store.subscribe(() => {
      seen += 1;
    });
    store.applyRotationDelta(0.5, 2.0);
    expect(store.getState().rotationX).toBe(CONTROL_LIMITS.maxRotationX);
    store.applyZoomFactor(1.5);
    expect(store.getState().scale).toBeCloseTo(1.5);
    store.applyZoomFactor(Number.NaN);
    expect(store.getState().scale).toBeCloseTo(1.5);
    expect(seen).toBe(2);
    unsub();
  });
});
