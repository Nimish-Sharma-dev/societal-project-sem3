# Modified from enricollen/fastRTC-voice-agent (Apache-2.0):
#   src/speech/stt/whisper_stt.py
# Changes:
#   - Default model changed from large-v3 to base.en for low-latency laptop/CPU inference.
#   - Default language changed from "it" to "en".
#   - Added device/compute_type/local_files_only configuration so GPU VRAM stays free for Ollama.
#   - Accepts 1D, (channels, samples), and (samples, channels) numpy arrays and resamples in-memory
#     to 16 kHz mono float32 without requiring system ffmpeg or temp files for WAV inputs.
#   - Added transcribe_bytes() using stdlib wave / PyAV fallback for HTTP push-to-talk uploads.
"""Local Whisper STT provider backed by faster-whisper."""

from __future__ import annotations

import os
import tempfile
import threading
from typing import Tuple

import numpy as np
from loguru import logger

from ..audio_utils import decode_wav_bytes, to_mono_float32
from .provider import ProviderSTT

_WHISPER_SR = 16000


def _resample_linear(audio: np.ndarray, src_sr: int, dst_sr: int = _WHISPER_SR) -> np.ndarray:
    if src_sr == dst_sr or audio.size == 0:
        return audio.astype(np.float32, copy=False)
    duration = audio.shape[0] / float(src_sr)
    dst_len = max(1, int(round(duration * dst_sr)))
    src_x = np.linspace(0.0, duration, num=audio.shape[0], endpoint=False)
    dst_x = np.linspace(0.0, duration, num=dst_len, endpoint=False)
    return np.interp(dst_x, src_x, audio).astype(np.float32)


class WhisperSTT(ProviderSTT):
    """Local faster-whisper speech-to-text provider."""

    def __init__(
        self,
        model_size: str | None = None,
        language: str | None = None,
        device: str | None = None,
        compute_type: str | None = None,
        local_files_only: bool = False,
    ):
        self.model_size = model_size or os.getenv("WHISPER_MODEL_SIZE", "base.en")
        self.default_language = language or os.getenv("WHISPER_LANGUAGE", "en")
        self.device = (device or os.getenv("WHISPER_DEVICE", "cpu")).lower()
        default_compute = "float16" if self.device == "cuda" else "int8"
        self.compute_type = compute_type or os.getenv("WHISPER_COMPUTE_TYPE", default_compute)
        self.local_files_only = local_files_only
        self.model = None
        self.initialized = False
        self.last_error: str | None = None
        self._lock = threading.RLock()

    def initialize(self) -> None:
        with self._lock:
            if self.initialized and self.model is not None:
                return
            try:
                from faster_whisper import WhisperModel

                self.model = WhisperModel(
                    self.model_size,
                    device=self.device,
                    compute_type=self.compute_type,
                    local_files_only=self.local_files_only,
                )
                self.initialized = True
                self.last_error = None
                logger.info(
                    f"Whisper STT initialized: model={self.model_size}, device={self.device}, "
                    f"compute_type={self.compute_type}, local_only={self.local_files_only}"
                )
            except Exception as exc:
                self.initialized = False
                self.last_error = str(exc)
                logger.error(f"Failed to initialize Whisper model '{self.model_size}': {exc}")
                raise

    def speech_to_text(
        self,
        audio: Tuple[int, np.ndarray],
        language_code: str | None = None,
        beam_size: int = 3,
        **kwargs,
    ) -> str:
        if not audio or len(audio) != 2:
            logger.warning("Invalid audio tuple provided to WhisperSTT")
            return ""

        if not self.initialized:
            self.initialize()

        sample_rate, samples = audio
        mono = to_mono_float32(samples)
        if mono.size == 0:
            return ""
        audio_16k = _resample_linear(mono, int(sample_rate), _WHISPER_SR)
        language = language_code or self.default_language

        with self._lock:
            segments, _info = self.model.transcribe(
                audio_16k,
                language=language,
                beam_size=beam_size,
                without_timestamps=True,
                vad_filter=False,
            )
            text = " ".join(seg.text.strip() for seg in segments if seg.text and seg.text.strip())
            return text.strip()

    def transcribe_bytes(
        self,
        audio_bytes: bytes,
        filename: str = "recording.wav",
        language_code: str | None = None,
        beam_size: int = 3,
    ) -> str:
        """Transcribe uploaded audio bytes (WAV decoded in-memory; other containers via PyAV)."""
        if not audio_bytes:
            return ""

        try:
            sr, mono = decode_wav_bytes(audio_bytes)
            return self.speech_to_text((sr, mono), language_code=language_code, beam_size=beam_size)
        except Exception as wav_err:
            logger.debug(f"WAV fast-path failed for '{filename}', falling back to container decode: {wav_err}")

        if not self.initialized:
            self.initialize()

        suffix = os.path.splitext(filename)[1] or ".webm"
        tmp_path = ""
        try:
            with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                tmp.write(audio_bytes)
                tmp_path = tmp.name
            language = language_code or self.default_language
            with self._lock:
                segments, _info = self.model.transcribe(
                    tmp_path,
                    language=language,
                    beam_size=beam_size,
                    without_timestamps=True,
                    vad_filter=False,
                )
                text = " ".join(seg.text.strip() for seg in segments if seg.text and seg.text.strip())
                return text.strip()
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass
