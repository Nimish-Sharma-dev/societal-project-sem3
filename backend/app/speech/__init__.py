# Modified from enricollen/fastRTC-voice-agent (Apache-2.0).
# Cloud STT/TTS providers (ElevenLabs, Groq, OpenAI) have been removed.
"""Local-only speech services (faster-whisper STT and Kokoro TTS)."""

from .provider import ProviderSTT, ProviderTTS
from .whisper_stt import WhisperSTT
from .kokoro_tts import KokoroTTS
from .speech_service import SpeechService

__all__ = [
    "ProviderSTT",
    "ProviderTTS",
    "WhisperSTT",
    "KokoroTTS",
    "SpeechService",
]
