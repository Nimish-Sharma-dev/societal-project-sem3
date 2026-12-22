/** Safe base64 WAV playback manager with overlap prevention. */

export class AudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;

  playBase64(base64: string, mime = "audio/wav", onEnded?: () => void): Promise<void> {
    this.stop();

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    this.objectUrl = url;

    const audio = new Audio(url);
    this.audio = audio;
    audio.onended = () => {
      this.stop();
      onEnded?.();
    };
    audio.onerror = () => {
      this.stop();
      onEnded?.();
    };
    return audio.play().catch((error) => {
      if (this.audio !== audio) return;
      this.stop();
      throw error;
    });
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.removeAttribute("src");
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
