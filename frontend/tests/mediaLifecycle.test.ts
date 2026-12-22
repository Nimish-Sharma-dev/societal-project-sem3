import { afterEach, expect, it, vi } from "vitest";
import { HandTracker } from "../src/gestures/HandTracker";
import { WavRecorder } from "../src/services/audioRecorder";

const vision = vi.hoisted(() => ({
  forVisionTasks: vi.fn(),
  createFromOptions: vi.fn(),
}));
vi.mock("@mediapipe/tasks-vision", () => ({ FilesetResolver: vision, HandLandmarker: vision }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function devices() {
  const stop = vi.fn();
  const stream = { getTracks: () => [{ stop }] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  return { stop, stream, getUserMedia };
}

it.each(["assets", "model", "permission", "play"])("discards %s after tracker disposal", async (stage) => {
  const { stop, stream, getUserMedia } = devices();
  const model = { close: vi.fn() };
  const video = { play: vi.fn().mockResolvedValue(undefined), pause: vi.fn() };
  const assets = vi.fn().mockResolvedValue({ ok: true });
  vision.createFromOptions.mockResolvedValue(model);
  vi.stubGlobal("fetch", assets);
  vi.stubGlobal("document", { createElement: () => video });
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 12));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const callbacks = { onGesture: vi.fn(), onStatus: vi.fn(), onError: vi.fn() };
  const tracker = new HandTracker(callbacks);
  const steps = {
    assets: [assets, { ok: true }],
    model: [vision.createFromOptions, model],
    permission: [getUserMedia, stream],
    play: [video.play, undefined],
  } as const;
  const [operation, value] = steps[stage as keyof typeof steps];
  let release!: (value: unknown) => void;
  operation.mockReturnValueOnce(new Promise((resolve) => { release = resolve; }));
  const pending = tracker.start();
  await vi.waitFor(() => expect(operation).toHaveBeenCalled());
  tracker.dispose();
  release(value);
  expect(await pending).toBe(false);
  expect(requestAnimationFrame).not.toHaveBeenCalled();
  expect(callbacks.onError).not.toHaveBeenCalled();
  const opened = stage === "permission" || stage === "play" ? 1 : 0;
  expect(stop).toHaveBeenCalledTimes(opened);
  expect(getUserMedia).toHaveBeenCalledTimes(opened);
  expect(model.close).toHaveBeenCalledTimes(stage === "assets" ? 0 : 1);
  expect(await tracker.start()).toBe(true);
  expect(await tracker.start()).toBe(true);
  expect(getUserMedia).toHaveBeenCalledTimes(opened + 1);
  tracker.dispose();
  expect(stop).toHaveBeenCalledTimes(opened + 1);
  expect(cancelAnimationFrame).toHaveBeenCalledWith(12);
});

it("stops a late microphone grant and releases a stream on audio initialization failure", async () => {
  const { stop } = devices();
  const recorder = new WavRecorder();
  const pending = recorder.start();
  await recorder.cancel();
  await pending;
  expect(stop).toHaveBeenCalledTimes(1);
  vi.stubGlobal("window", { AudioContext: class { constructor() { throw Error("audio"); } } });
  await expect(recorder.start()).rejects.toThrow("audio");
  await recorder.cancel();
  expect(stop).toHaveBeenCalledTimes(2);
});

it("releases every node and emits mono PCM WAV across recordings", async () => {
  const { stop } = devices();
  const disconnect = vi.fn();
  const close = vi.fn();
  const node = { connect: vi.fn(), disconnect, gain: { value: 1 }, onaudioprocess: vi.fn() };
  vi.stubGlobal("window", {
    AudioContext: class {
      sampleRate = 48000;
      createMediaStreamSource = () => node;
      createScriptProcessor = () => node;
      createGain = () => node;
      close = close;
    },
  });
  const recorder = new WavRecorder();
  for (let i = 0; i < 2; i++) {
    await recorder.start();
    node.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(30) } });
    const blob = await recorder.stop();
    const view = new DataView(await blob.arrayBuffer());
    expect(blob.type).toBe("audio/wav");
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(40, true)).toBe(20);
  }
  await recorder.start();
  await recorder.cancel();
  await recorder.cancel();
  expect(disconnect).toHaveBeenCalledTimes(9);
  expect(stop).toHaveBeenCalledTimes(3);
  expect(close).toHaveBeenCalledTimes(3);
});
