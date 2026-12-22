# Modified from enricollen/fastRTC-voice-agent (Apache-2.0):
#   src/speech/tts/kokoro_tts.py
# Changes:
#   - Default language changed from Italian ("i") to American English ("a") and voice "af_heart".
#   - Supports local voice .pt files in voices_dir AND Kokoro's cached Hugging Face voice files.
#   - Honors LOCAL_FILES_ONLY via HF_HUB_OFFLINE so offline sessions never hit the network.
#   - Removed hardcoded Italian fallback lists and fixed missing-voice retry loop.
"""Local Kokoro-82M text-to-speech provider."""

from __future__ import annotations

import os
import threading
from pathlib import Path
from typing import Generator, Tuple

import numpy as np
from loguru import logger

from .provider import ProviderTTS
from .spoken_math import spoken_math


class KokoroTTS(ProviderTTS):
    """Local Kokoro TTS implementation (24 kHz mono audio)."""

    def __init__(
        self,
        language: str | None = None,
        voice: str | None = None,
        speed: float | None = None,
        voices_dir: Path | None = None,
        local_files_only: bool = False,
    ):
        self.default_language = language or os.getenv("KOKORO_LANGUAGE", "a")
        self.default_voice = voice or os.getenv("KOKORO_VOICE", "af_heart")
        self.default_speed = float(speed if speed is not None else os.getenv("KOKORO_SPEED", "1.0"))
        self.voices_dir = Path(voices_dir) if voices_dir else Path("voices")
        self.local_files_only = local_files_only
        self.sample_rate = 24000
        self.pipeline = None
        self.voice_ready = False
        self.initialized = False
        self.last_error: str | None = None
        # Serialize pipeline/espeak-ng calls across FastAPI worker threads and FastRTC.
        self._lock = threading.RLock()

    def initialize(self) -> None:
        with self._lock:
            if self.initialized and self.pipeline is not None:
                return
            try:
                if self.local_files_only:
                    os.environ.setdefault("HF_HUB_OFFLINE", "1")
                    os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
                from kokoro import KPipeline

                self.pipeline = KPipeline(lang_code=self.default_language, repo_id="hexgrad/Kokoro-82M")
                self.initialized = True
                self.last_error = None
                logger.info(
                    f"Kokoro TTS initialized: lang={self.default_language}, voice={self.default_voice}, "
                    f"local_only={self.local_files_only}"
                )
            except Exception as exc:
                self.initialized = False
                self.last_error = str(exc)
                logger.error(f"Failed to initialize Kokoro TTS: {exc}")
                raise

    def _resolve_voice(self, voice_name: str) -> str:
        clean = voice_name.removesuffix(".pt")
        local_pt = self.voices_dir / f"{clean}.pt"
        if local_pt.is_file():
            return str(local_pt.resolve())
        return clean

    def text_to_speech(
        self,
        text: str,
        voice_id: str | None = None,
        language: str | None = None,
        speed: float | None = None,
        **kwargs,
    ) -> Generator[Tuple[int, np.ndarray], None, None]:
        if not text or not text.strip():
            return

        if not self.initialized or self.pipeline is None:
            self.initialize()

        voice = self._resolve_voice(voice_id or self.default_voice)
        use_speed = self.default_speed if speed is None else float(speed)

        with self._lock:
            generator = self.pipeline(
                spoken_math(text.strip()),
                voice=voice,
                speed=use_speed,
                split_pattern=r"\n+",
            )
            for _graphemes, _phonemes, audio in generator:
                if audio is None:
                    continue
                if hasattr(audio, "detach"):
                    arr = audio.detach().cpu().numpy()
                else:
                    arr = np.asarray(audio)
                arr = arr.astype(np.float32).reshape(1, -1)
                self.voice_ready = bool(arr.size and np.isfinite(arr).all() and np.any(arr))
                yield (self.sample_rate, arr)

    def synthesize_array(
        self,
        text: str,
        voice_id: str | None = None,
        speed: float | None = None,
    ) -> Tuple[int, np.ndarray]:
        chunks = [chunk for _sr, chunk in self.text_to_speech(text, voice_id=voice_id, speed=speed)]
        if not chunks:
            return self.sample_rate, np.zeros((1, 0), dtype=np.float32)
        return self.sample_rate, np.concatenate(chunks, axis=1)
