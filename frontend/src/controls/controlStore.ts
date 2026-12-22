import type { ControlAction } from "../types/module";

export interface ControlState {
  /** Target rotation around the vertical Y axis in radians. */
  rotationY: number;
  /** Target vertical tilt around the X axis in radians (clamped). */
  rotationX: number;
  /** Target uniform scale factor (clamped). */
  scale: number;
  /** Whether the module's physics/animation loop is running. */
  isRunning: boolean;
  /** Monotonically increasing counter signalling a simulation reset request. */
  resetToken: number;
  /** Last dispatched discrete action for status feedback. */
  lastAction: ControlAction | null;
}

export const CONTROL_LIMITS = {
  rotateStepRad: Math.PI / 6, // 30 degrees per button/voice command
  zoomStepFactor: 1.18,
  minScale: 0.5,
  maxScale: 2.6,
  minRotationX: -0.65,
  maxRotationX: 0.65,
  defaultRotationY: 0,
  defaultRotationX: 0.08,
  defaultScale: 1.0,
} as const;

export function createInitialControlState(): ControlState {
  return {
    rotationY: CONTROL_LIMITS.defaultRotationY,
    rotationX: CONTROL_LIMITS.defaultRotationX,
    scale: CONTROL_LIMITS.defaultScale,
    isRunning: true,
    resetToken: 0,
    lastAction: null,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function reduceControlAction(state: ControlState, action: ControlAction): ControlState {
  switch (action) {
    case "rotateLeft":
      return {
        ...state,
        rotationY: state.rotationY - CONTROL_LIMITS.rotateStepRad,
        lastAction: action,
      };
    case "rotateRight":
      return {
        ...state,
        rotationY: state.rotationY + CONTROL_LIMITS.rotateStepRad,
        lastAction: action,
      };
    case "zoomIn":
      return {
        ...state,
        scale: clamp(
          state.scale * CONTROL_LIMITS.zoomStepFactor,
          CONTROL_LIMITS.minScale,
          CONTROL_LIMITS.maxScale,
        ),
        lastAction: action,
      };
    case "zoomOut":
      return {
        ...state,
        scale: clamp(
          state.scale / CONTROL_LIMITS.zoomStepFactor,
          CONTROL_LIMITS.minScale,
          CONTROL_LIMITS.maxScale,
        ),
        lastAction: action,
      };
    case "stop":
      return {
        ...state,
        isRunning: false,
        lastAction: action,
      };
    case "start":
      return {
        ...state,
        isRunning: true,
        lastAction: action,
      };
    case "reset":
      return {
        ...createInitialControlState(),
        resetToken: state.resetToken + 1,
        lastAction: action,
      };
  }
}

export type ControlListener = (state: ControlState) => void;

/** Single shared control store consumed by buttons, voice commands, gestures, and Three.js viewer. */
export class ControlStore {
  private state: ControlState;
  private listeners = new Set<ControlListener>();

  constructor(initial: ControlState = createInitialControlState()) {
    this.state = { ...initial };
  }

  getState(): ControlState {
    return this.state;
  }

  dispatch(action: ControlAction): ControlState {
    this.state = reduceControlAction(this.state, action);
    this.emit();
    return this.state;
  }

  applyRotationDelta(deltaY: number, deltaX = 0): ControlState {
    if (!Number.isFinite(deltaY) || !Number.isFinite(deltaX)) {
      return this.state;
    }
    this.state = {
      ...this.state,
      rotationY: this.state.rotationY + deltaY,
      rotationX: clamp(
        this.state.rotationX + deltaX,
        CONTROL_LIMITS.minRotationX,
        CONTROL_LIMITS.maxRotationX,
      ),
    };
    this.emit();
    return this.state;
  }

  applyZoomFactor(factor: number): ControlState {
    if (!Number.isFinite(factor) || factor <= 0) {
      return this.state;
    }
    this.state = {
      ...this.state,
      scale: clamp(this.state.scale * factor, CONTROL_LIMITS.minScale, CONTROL_LIMITS.maxScale),
    };
    this.emit();
    return this.state;
  }

  subscribe(listener: ControlListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
