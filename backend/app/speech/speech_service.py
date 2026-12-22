# Modified from enricollen/fastRTC-voice-agent (Apache-2.0):
#   src/speech/speech_service.py
# Changes:
#   - Removed ElevenLabs, Groq, and OpenAI providers completely.
#   - Retains only local faster-whisper STT and local Kokoro TTS.
#   - Lazy initialization keeps startup fast and lets typed Q&A / buttons work before models load.
"""Local-only SpeechService orchestrating Whisper STT and Kokoro TTS."""

from __future__ import annotations

from typing import Generator, Tuple

import numpy as np

from ..audio_utils import encode_pcm16_wav
from ..config import Settings
from .kokoro_tts import KokoroTTS
from .whisper_stt import WhisperSTT


class SpeechService:
    """Facade over local Whisper STT and local Kokoro TTS."""

    def __init__(self, stt: WhisperSTT, tts: KokoroTTS):
        self.stt = stt
        self.tts = tts

    @classmethod
    def from_settings(cls, settings: Settings) -> "SpeechService":
        stt = WhisperSTT(
            model_size=settings.whisper_model_size,
            language=settings.whisper_language,
            device=settings.whisper_device,
            compute_type=settings.whisper_compute_type,
            local_files_only=settings.local_files_only,
        )
        tts = KokoroTTS(
            language=settings.kokoro_language,
            voice=settings.kokoro_voice,
            speed=settings.kokoro_speed,
            voices_dir=settings.kokoro_voices_dir,
            local_files_only=settings.local_files_only,
        )
        return cls(stt=stt, tts=tts)

    def speech_to_text(
        self,
        audio: Tuple[int, np.ndarray],
        language_code: str | None = None,
        **kwargs,
    ) -> str:
        return self.stt.speech_to_text(audio, language_code=language_code, **kwargs)

    def transcribe_bytes(
        self,
        audio_bytes: bytes,
        filename: str = "recording.wav",
        language_code: str | None = None,
    ) -> str:
        return self.stt.transcribe_bytes(audio_bytes, filename=filename, language_code=language_code)

    def text_to_speech(
        self,
        text: str,
        voice_id: str | None = None,
        speed: float | None = None,
        **kwargs,
    ) -> Generator[Tuple[int, np.ndarray], None, None]:
        yield from self.tts.text_to_speech(text, voice_id=voice_id, speed=speed, **kwargs)

    def synthesize_wav(
        self,
        text: str,
        voice_id: str | None = None,
        speed: float | None = None,
    ) -> tuple[int, bytes]:
        sr, arr = self.tts.synthesize_array(text, voice_id=voice_id, speed=speed)
        return sr, encode_pcm16_wav(arr, sr)
