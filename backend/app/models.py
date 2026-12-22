"""Pydantic request and response models for the local physics lab API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

ControlAction = Literal[
    "rotateLeft",
    "rotateRight",
    "zoomIn",
    "zoomOut",
    "stop",
    "start",
    "reset",
]


class ModuleEntry(BaseModel):
    id: str
    titleKey: str
    descriptionKey: str
    model: str
    graph: str
    usesMechanics: bool = False
    defaultMode: Literal["screen", "hologram"] = "screen"
    ready: bool = True


class AskRequest(BaseModel):
    module_id: str = Field(..., min_length=1, max_length=64)
    question: str = Field(..., min_length=1, max_length=1000)
    synthesize_audio: bool = True


class AnswerResponse(BaseModel):
    type: Literal["answer"] = "answer"
    module_id: str
    question: str
    answer: str
    grounded: bool
    matched_concepts: list[str] = Field(default_factory=list)
    llm_called: bool
    audio_base64: str | None = None
    audio_mime: str | None = None
    tts_error: str | None = None
    ollama_error: str | None = None
    model: str | None = None


class VoiceResponse(BaseModel):
    type: Literal["command", "answer", "empty"]
    module_id: str
    transcript: str
    action: ControlAction | None = None
    answer: str | None = None
    grounded: bool | None = None
    matched_concepts: list[str] = Field(default_factory=list)
    llm_called: bool = False
    audio_base64: str | None = None
    audio_mime: str | None = None
    tts_error: str | None = None
    ollama_error: str | None = None
    stt_error: str | None = None
    model: str | None = None


class TtsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    voice_id: str | None = None
    speed: float | None = Field(default=None, ge=0.5, le=2.0)


class TtsResponse(BaseModel):
    audio_base64: str | None = None
    audio_mime: str | None = None
    sample_rate: int | None = None
    error: str | None = None


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    ollama_reachable: bool
    ollama_model: str
    ollama_model_installed: bool
    available_ollama_models: list[str] = Field(default_factory=list)
    whisper_model: str
    whisper_ready: bool
    kokoro_voice: str
    kokoro_ready: bool
    fastrtc_enabled: bool
    fastrtc_mounted: bool
    modules_count: int
