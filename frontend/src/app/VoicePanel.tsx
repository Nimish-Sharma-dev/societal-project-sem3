import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { t } from "../locales";
import { askQuestion, sendVoiceClip } from "../services/api";
import { AudioPlayer } from "../services/audioPlayer";
import { WavRecorder } from "../services/audioRecorder";
import type { ControlAction } from "../types/module";

interface VoicePanelProps {
  moduleId: string;
  onAction: (action: ControlAction) => void;
  compact?: boolean;
}

interface ExchangeState {
  transcript?: string;
  commandAction?: ControlAction;
  answer?: string;
  grounded?: boolean;
  llmCalled?: boolean;
  concepts?: string[];
  audioBase64?: string | null;
  audioMime?: string | null;
}

export function VoicePanel({ moduleId, onAction, compact = false }: VoicePanelProps) {
  const recorderRef = useRef<WavRecorder | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  if (!recorderRef.current) recorderRef.current = new WavRecorder();
  if (!playerRef.current) playerRef.current = new AudioPlayer();

  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    const recorder = recorderRef.current;
    const player = playerRef.current;
    return () => {
      mounted.current = false;
      void recorder?.cancel();
      player?.stop();
    };
  }, []);

  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [typedQuestion, setTypedQuestion] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [exchange, setExchange] = useState<ExchangeState | null>(null);

  const playAudio = (b64: string, mime = "audio/wav") => {
    setPlaybackBlocked(false);
    setPlaying(true);
    playerRef.current?.playBase64(b64, mime, () => mounted.current && setPlaying(false)).catch(() => {
      if (!mounted.current) return;
      setPlaying(false);
      setPlaybackBlocked(true);
    });
  };

  const stopAudio = () => {
    playerRef.current?.stop();
    setPlaying(false);
  };

  const toggleRecording = async () => {
    const recorder = recorderRef.current;
    if (!recorder || busy) return;
    setNotice(null);
    setPlaybackBlocked(false);

    if (!recording) {
      stopAudio();
      setBusy(true);
      try {
        await recorder.start();
        if (!mounted.current) return;
        setRecording(true);
      } catch {
        if (!mounted.current) return;
        setNotice(compact ? t("voice.hologramMicError") : t("voice.micError") + " " + t("voice.micHttpsHint"));
      } finally {
        if (mounted.current) setBusy(false);
      }
      return;
    }

    setRecording(false);
    setBusy(true);
    try {
      const wavBlob = await recorder.stop();
      if (!mounted.current) return;
      const resp = await sendVoiceClip(moduleId, wavBlob, true);
      if (!mounted.current) return;

      if (resp.stt_error) {
        setNotice(t(compact ? "voice.hologramSttError" : "voice.sttError"));
        return;
      }
      if (resp.type === "empty" || !resp.transcript) {
        setNotice(t("voice.emptySpeech"));
        return;
      }
      if (resp.type === "command" && resp.action) {
        onAction(resp.action);
        setExchange({
          transcript: resp.transcript,
          commandAction: resp.action,
          llmCalled: false,
        });
        return;
      }

      setExchange({
        transcript: resp.transcript,
        answer: resp.answer ?? "",
        grounded: resp.grounded ?? undefined,
        llmCalled: resp.llm_called,
        concepts: resp.matched_concepts,
        audioBase64: resp.audio_base64,
        audioMime: resp.audio_mime,
      });

      if (resp.tts_error) {
        setNotice(t(compact ? "voice.hologramTtsError" : "voice.ttsUnavailable"));
      } else if (resp.ollama_error) {
        setNotice(t("voice.ollamaUnavailable"));
      }

      if (resp.audio_base64) {
        playAudio(resp.audio_base64, resp.audio_mime ?? "audio/wav");
      }
    } catch {
      if (mounted.current) setNotice(t("voice.requestFailed"));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const handleTypedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = typedQuestion.trim();
    if (!q || busy) return;
    stopAudio();
    setNotice(null);
    setPlaybackBlocked(false);
    setBusy(true);
    try {
      const resp = await askQuestion(moduleId, q, true);
      if (!mounted.current) return;
      setExchange({
        transcript: q,
        answer: resp.answer,
        grounded: resp.grounded,
        llmCalled: resp.llm_called,
        concepts: resp.matched_concepts,
        audioBase64: resp.audio_base64,
        audioMime: resp.audio_mime,
      });
      setTypedQuestion("");
      if (resp.tts_error) {
        setNotice(t(compact ? "voice.hologramTtsError" : "voice.ttsUnavailable"));
      } else if (resp.ollama_error) {
        setNotice(t("voice.ollamaUnavailable"));
      }
      if (resp.audio_base64) {
        playAudio(resp.audio_base64, resp.audio_mime ?? "audio/wav");
      }
    } catch {
      if (mounted.current) setNotice(t("voice.requestFailed"));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const talkButton = (
    <button
      aria-pressed={recording}
      type="button"
      className={`btn btn-ptt ${recording ? "btn-recording" : ""}`}
      onClick={toggleRecording}
      disabled={busy}
    >
      {busy
        ? t("voice.processing")
        : recording
          ? t("voice.stopRecording")
          : t("voice.pushToTalk")}
    </button>
  );

  if (compact) {
    return (
      <>
        {talkButton}
        {exchange?.audioBase64 && !recording && !busy && (
          <button
            type="button"
            className="btn btn-small"
            onClick={() => playing ? stopAudio() : playAudio(exchange.audioBase64!, exchange.audioMime ?? "audio/wav")}
          >
            {playing ? t("voice.stopAudio") : t("voice.replayAudio")}
          </button>
        )}
        {playbackBlocked && <span role="alert">{t("voice.replayHint")}</span>}
        {notice && <span role="alert">{notice}</span>}
        {exchange?.answer && !exchange.audioBase64 && !busy && !recording && (
          <details className="answer-fallback">
            <summary>{t("voice.readAnswer")}</summary>
            {exchange.answer}
          </details>
        )}
      </>
    );
  }

  return (
    <section className="panel-section chat-panel" aria-label={t("voice.heading")}>
      <div className="section-header">
        <h2>{t("voice.heading")}</h2>
        {talkButton}
      </div>

      <p className="muted-line">
        {t("voice.commandHint")} {t("voice.questionHint")}
      </p>

      {playbackBlocked && <div className="notice-banner" role="alert">{t("voice.replayHint")}</div>}
      {notice && (
        <div className="notice-banner" role="alert">
          {notice}
        </div>
      )}

      {exchange && (
        <div className="exchange-card">
          {exchange.transcript && (
            <p className="exchange-line">
              <span className="exchange-label">{t("voice.youSaid")}:</span> {exchange.transcript}
            </p>
          )}
          {exchange.commandAction && (
            <p className="exchange-meta pill-ok">
              {t("voice.commandExecuted")} → <strong>{t(`controls.${exchange.commandAction}`)}</strong>
            </p>
          )}
          {exchange.answer && (
            <>
              <p className="exchange-line">
                <span className="exchange-label">{t("voice.tutorAnswer")}:</span> {exchange.answer}
              </p>
              <div className="exchange-footer">
                <span className={`pill ${exchange.grounded ? "pill-ok" : "pill-warn"}`}>
                  {exchange.grounded ? t("voice.groundedLabel") : t("voice.outOfScopeLabel")}
                </span>
                {exchange.audioBase64 && (
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() =>
                      playing
                        ? stopAudio()
                        : playAudio(exchange.audioBase64!, exchange.audioMime ?? "audio/wav")
                    }
                  >
                    {playing ? t("voice.stopAudio") : t("voice.replayAudio")}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <form className="typed-form" onSubmit={handleTypedSubmit}>
        <label htmlFor="typed-question-input" className="muted-line">
          {t("voice.typedLabel")}
        </label>
        <div className="typed-row">
          <textarea
            id="typed-question-input"
            rows={4}
            value={typedQuestion}
            onChange={(e) => setTypedQuestion(e.target.value)}
            placeholder={t("voice.typedPlaceholder")}
            disabled={busy}
          />
          <button type="submit" className="btn btn-primary" disabled={busy || !typedQuestion.trim()}>
            {busy ? t("voice.asking") : t("voice.askButton")}
          </button>
        </div>
      </form>
    </section>
  );
}
