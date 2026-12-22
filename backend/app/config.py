"""Environment-driven configuration for local-only physics lab backend."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parents[1]

# Load backend/.env if present without overriding explicit process environment variables.
load_dotenv(BACKEND_DIR / ".env", override=False)


def _resolve_path(raw: str, default_base: Path) -> Path:
    path = Path(raw)
    return path if path.is_absolute() else (default_base / path).resolve()


def _as_bool(raw: str | None, default: bool = False) -> bool:
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    ollama_api_base: str
    ollama_model: str
    ollama_temperature: float
    ollama_timeout_seconds: float

    whisper_model_size: str
    whisper_language: str
    whisper_device: str
    whisper_compute_type: str

    kokoro_language: str
    kokoro_voice: str
    kokoro_speed: float
    kokoro_voices_dir: Path

    local_files_only: bool
    enable_fastrtc: bool
    preload_stt: bool
    preload_tts: bool

    modules_dir: Path
    frontend_dist_dir: Path

    host: str
    port: int
    tls_cert_file: Path
    tls_key_file: Path


def get_settings() -> Settings:
    offline = _as_bool(os.getenv("LOCAL_FILES_ONLY"))
    return Settings(
        ollama_api_base=os.getenv("OLLAMA_API_BASE", "http://127.0.0.1:11434").rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "gemma3:4b"),
        ollama_temperature=float(os.getenv("OLLAMA_TEMPERATURE", "0.2")),
        ollama_timeout_seconds=float(os.getenv("OLLAMA_TIMEOUT_SECONDS", "90")),
        whisper_model_size=os.getenv("WHISPER_MODEL_SIZE", "base.en"),
        whisper_language=os.getenv("WHISPER_LANGUAGE", "en"),
        whisper_device=os.getenv("WHISPER_DEVICE", "cpu"),
        whisper_compute_type=os.getenv("WHISPER_COMPUTE_TYPE", "int8"),
        kokoro_language=os.getenv("KOKORO_LANGUAGE", "a"),
        kokoro_voice=os.getenv("KOKORO_VOICE", "af_heart"),
        kokoro_speed=float(os.getenv("KOKORO_SPEED", "1.0")),
        kokoro_voices_dir=_resolve_path(os.getenv("KOKORO_VOICES_DIR", "voices"), BACKEND_DIR),
        local_files_only=offline,
        enable_fastrtc=_as_bool(os.getenv("ENABLE_FASTRTC"), default=True),
        preload_stt=_as_bool(os.getenv("PRELOAD_STT"), default=offline),
        preload_tts=_as_bool(os.getenv("PRELOAD_TTS"), default=offline),
        modules_dir=_resolve_path(os.getenv("MODULES_DIR", "frontend/public/modules"), REPO_ROOT),
        frontend_dist_dir=_resolve_path(os.getenv("FRONTEND_DIST_DIR", "frontend/dist"), REPO_ROOT),
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", "8443")),
        tls_cert_file=_resolve_path(os.getenv("TLS_CERT_FILE", "certs/cert.pem"), REPO_ROOT),
        tls_key_file=_resolve_path(os.getenv("TLS_KEY_FILE", "certs/key.pem"), REPO_ROOT),
    )
