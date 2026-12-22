# Modified from enricollen/fastRTC-voice-agent (Apache-2.0):
#   src/speech/stt/provider.py and src/speech/tts/provider.py
# Consolidated into one local-only provider interface module.
"""Abstract base interfaces for local STT and TTS providers."""

from __future__ import annotations

import abc
from typing import Generator, Tuple

import numpy as np


class ProviderSTT(abc.ABC):
    """Base interface for local speech-to-text providers."""

    initialized: bool = False

    @abc.abstractmethod
    def initialize(self) -> None:
        """Load the local speech-to-text model."""

    @abc.abstractmethod
    def speech_to_text(
        self,
        audio: Tuple[int, np.ndarray],
        language_code: str | None = None,
        **kwargs,
    ) -> str:
        """Transcribe an (sample_rate, audio_array) tuple to text."""


class ProviderTTS(abc.ABC):
    """Base interface for local text-to-speech providers."""

    initialized: bool = False

    @abc.abstractmethod
    def initialize(self) -> None:
        """Load the local text-to-speech model."""

    @abc.abstractmethod
    def text_to_speech(
        self,
        text: str,
        voice_id: str | None = None,
        language: str | None = None,
        speed: float = 1.0,
        **kwargs,
    ) -> Generator[Tuple[int, np.ndarray], None, None]:
        """Yield (sample_rate, audio_array) chunks for synthesized speech."""
