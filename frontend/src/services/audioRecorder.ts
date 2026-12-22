/**
 * Browser push-to-talk recorder that captures mono PCM16 WAV directly via Web Audio API.
 * Avoids codec differences (WebM/MP4) and removes any server-side ffmpeg requirement.
 */

const TARGET_SAMPLE_RATE = 16000;

function downsample(input: Float32Array, srcRate: number, dstRate: number): Float32Array {
  if (srcRate === dstRate || input.length === 0) return input;
  const ratio = srcRate / dstRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    result[i] = count > 0 ? sum / count : input[Math.min(start, input.length - 1)];
  }
  return result;
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk length
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export class WavRecorder {
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = 48000;
  private generation = 0;
  private silence: GainNode | null = null;
  private recording = false;

  isRecording(): boolean {
    return this.recording;
  }

  async start(): Promise<void> {
    if (this.recording) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("MIC_UNSUPPORTED");
    }

    const generation = ++this.generation;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === "suspended") {
        await this.audioCtx.resume();
        if (generation !== this.generation) return;
      }
      this.sampleRate = this.audioCtx.sampleRate;
      this.chunks = [];

      this.source = this.audioCtx.createMediaStreamSource(this.stream);
      // ScriptProcessorNode remains universally supported on mobile Safari and Chrome over HTTPS.
      this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
      this.processor.onaudioprocess = (event) => {
        if (!this.recording) return;
        const channel = event.inputBuffer.getChannelData(0);
        this.chunks.push(new Float32Array(channel));
      };

      // Route through a silent gain node so the browser keeps pulling frames without speaker feedback.
      const silence = this.audioCtx.createGain();
      this.silence = silence;
      silence.gain.value = 0;

      this.source.connect(this.processor);
      this.processor.connect(silence);
      silence.connect(this.audioCtx.destination);
      this.recording = true;
    } catch (error) {
      if (generation === this.generation) await this.cancel();
      throw error;
    }
  }

  async stop(): Promise<Blob> {
    if (!this.recording) {
      return encodeWav(new Float32Array(0), TARGET_SAMPLE_RATE);
    }
    this.recording = false;

    const totalLength = this.chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of this.chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const resampled = downsample(merged, this.sampleRate, TARGET_SAMPLE_RATE);
    await this.cleanup();
    return encodeWav(resampled, TARGET_SAMPLE_RATE);
  }

  async cancel(): Promise<void> {
    this.recording = false;
    ++this.generation;
    await this.cleanup();
  }

  private async cleanup(): Promise<void> {
    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.silence?.disconnect();
    this.silence = null;
    this.chunks = [];
    const context = this.audioCtx;
    this.audioCtx = null;
    if (context) {
      try {
        await context.close();
      } catch {
        // Ignore close errors on already-closed contexts.
      }
    }
  }
}
