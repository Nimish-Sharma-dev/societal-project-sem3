"""FastAPI local server for Pepper's Ghost Physics Lab.

Serves:
  - Module catalog & health endpoints
  - Push-to-talk voice endpoint (Whisper -> direct command matcher OR graph+Ollama -> Kokoro)
  - Typed question endpoint (direct graph+Ollama -> optional Kokoro)
  - Optional FastRTC WebRTC audio stream (derived from enricollen/fastRTC-voice-agent)
  - WebSocket event feed for FastRTC hands-free voice events
  - Built static frontend assets from frontend/dist over the same HTTPS origin
"""

from __future__ import annotations

import asyncio
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from loguru import logger

from .audio_utils import wav_bytes_to_base64
from .command_matcher import match_command
from .config import Settings, get_settings
from .fastrtc_stream import create_fastrtc_stream
from .models import (
    AskRequest,
    AnswerResponse,
    HealthResponse,
    ModuleEntry,
    TtsRequest,
    TtsResponse,
    VoiceResponse,
)
from .modules_repo import ModuleNotFoundError, ModulesRepository
from .ollama_client import OllamaClient
from .qa_service import ModuleQAService
from .speech.speech_service import SpeechService


class _EventHub:
    def __init__(self) -> None:
        self._connections: list[WebSocket] = []
        self._loop: asyncio.AbstractEventLoop | None = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self._connections.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self._connections:
            self._connections.remove(ws)

    async def broadcast(self, payload: dict[str, Any]) -> None:
        for ws in list(self._connections):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(ws)

    def emit_threadsafe(self, payload: dict[str, Any]) -> None:
        if self._loop and not self._loop.is_closed():
            asyncio.run_coroutine_threadsafe(self.broadcast(payload), self._loop)


def create_app(
    settings: Settings | None = None,
    speech_service: SpeechService | None = None,
    ollama_client: OllamaClient | None = None,
) -> FastAPI:
    cfg = settings or get_settings()
    modules_repo = ModulesRepository(cfg.modules_dir)
    llm = ollama_client or OllamaClient(
        api_base=cfg.ollama_api_base,
        model=cfg.ollama_model,
        temperature=cfg.ollama_temperature,
        timeout_seconds=cfg.ollama_timeout_seconds,
    )
    qa_service = ModuleQAService(modules_repo=modules_repo, ollama_client=llm)
    speech = speech_service or SpeechService.from_settings(cfg)
    event_hub = _EventHub()
    active_state = {"module_id": "pendulum"}
    fastrtc_mounted = False

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        event_hub.set_loop(asyncio.get_running_loop())
        if cfg.local_files_only:
            try:
                await llm.warm_up()
            except Exception as exc:
                logger.warning(f"Ollama warm-up failed, keeping module notes available: {exc}")
        if cfg.preload_stt:
            try:
                await asyncio.to_thread(speech.stt.initialize)
            except Exception as exc:
                logger.warning(f"STT preload failed: {exc}")
        if cfg.preload_tts:
            try:
                # A pipeline alone does not load the selected voice or exercise synthesis.
                await asyncio.to_thread(speech.synthesize_wav, "Ready.")
            except Exception as exc:
                logger.warning(f"TTS preload failed: {exc}")
        yield

    app = FastAPI(title="Pepper's Ghost Physics Lab Local Service", lifespan=lifespan)

    # Allow local Vite dev server during development; production builds run on one origin.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "https://localhost:5173",
            "http://127.0.0.1:5173",
            "https://127.0.0.1:5173",
        ],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    if cfg.enable_fastrtc:
        try:
            stream = create_fastrtc_stream(
                speech_service=speech,
                qa_service=qa_service,
                get_active_module_id=lambda: active_state["module_id"],
                emit_event=event_hub.emit_threadsafe,
            )
            stream.mount(app, path="/fastrtc")
            fastrtc_mounted = True
            logger.info("FastRTC local voice stream mounted at /fastrtc")
        except Exception as exc:
            logger.warning(f"FastRTC stream not mounted (push-to-talk HTTP remains active): {exc}")

    @app.get("/api/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        reachable, installed, models = await llm.status()
        try:
            modules_count = len(modules_repo.list_modules())
        except Exception:
            modules_count = 0
        voice_ready = getattr(speech.tts, "voice_ready", speech.tts.initialized)
        ready = (
            reachable and installed and speech.stt.initialized and voice_ready
            and (not cfg.enable_fastrtc or fastrtc_mounted) and modules_count > 0
        )
        overall = "ok" if ready else "degraded"
        return HealthResponse(
            status=overall,
            ollama_reachable=reachable,
            ollama_model=llm.model,
            ollama_model_installed=installed,
            available_ollama_models=models,
            whisper_model=speech.stt.model_size,
            whisper_ready=speech.stt.initialized,
            kokoro_voice=speech.tts.default_voice,
            kokoro_ready=voice_ready,
            fastrtc_enabled=cfg.enable_fastrtc,
            fastrtc_mounted=fastrtc_mounted,
            modules_count=modules_count,
        )

    @app.get("/api/modules", response_model=list[ModuleEntry])
    async def list_modules() -> list[ModuleEntry]:
        try:
            return modules_repo.list_modules()
        except FileNotFoundError as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc

    @app.get("/api/modules/{module_id}/graph")
    async def get_module_graph(module_id: str) -> dict[str, Any]:
        try:
            active_state["module_id"] = module_id
            return modules_repo.load_graph(module_id)
        except ModuleNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.post("/api/ask", response_model=AnswerResponse)
    async def ask(req: AskRequest) -> AnswerResponse:
        active_state["module_id"] = req.module_id
        try:
            result = await qa_service.answer(req.module_id, req.question.strip())
        except ModuleNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        audio_b64: str | None = None
        audio_mime: str | None = None
        tts_error: str | None = None
        if req.synthesize_audio and result.answer:
            try:
                _sr, wav_bytes = await asyncio.to_thread(speech.synthesize_wav, result.answer)
                audio_b64 = wav_bytes_to_base64(wav_bytes)
                audio_mime = "audio/wav"
            except Exception as exc:
                logger.warning(f"Kokoro TTS failed: {exc}")
                tts_error = str(exc)

        return AnswerResponse(
            module_id=result.module_id,
            question=result.question,
            answer=result.answer,
            grounded=result.grounded,
            matched_concepts=result.matched_concepts,
            llm_called=result.llm_called,
            audio_base64=audio_b64,
            audio_mime=audio_mime,
            tts_error=tts_error,
            ollama_error=result.ollama_error,
            model=result.model,
        )

    @app.post("/api/tts", response_model=TtsResponse)
    async def tts(req: TtsRequest) -> TtsResponse:
        try:
            sr, wav_bytes = await asyncio.to_thread(
                speech.synthesize_wav, req.text, req.voice_id, req.speed
            )
            return TtsResponse(
                audio_base64=wav_bytes_to_base64(wav_bytes),
                audio_mime="audio/wav",
                sample_rate=sr,
            )
        except Exception as exc:
            logger.warning(f"TTS endpoint failed: {exc}")
            return TtsResponse(error=str(exc))

    @app.post("/api/voice", response_model=VoiceResponse)
    async def voice(
        module_id: str = Form(...),
        audio: UploadFile = File(...),
        synthesize_audio: bool = Form(True),
    ) -> VoiceResponse:
        active_state["module_id"] = module_id
        # Validate module exists before doing speech/LLM work.
        try:
            modules_repo.get_module(module_id)
        except ModuleNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        audio_bytes = await audio.read()
        if not audio_bytes:
            return VoiceResponse(type="empty", module_id=module_id, transcript="", stt_error="Empty audio clip")

        try:
            transcript = await asyncio.to_thread(
                speech.transcribe_bytes,
                audio_bytes,
                audio.filename or "recording.wav",
            )
        except Exception as exc:
            logger.error(f"Whisper STT failed: {exc}")
            return VoiceResponse(
                type="empty",
                module_id=module_id,
                transcript="",
                stt_error=str(exc),
            )

        cleaned = transcript.strip()
        if not cleaned:
            return VoiceResponse(type="empty", module_id=module_id, transcript="")

        # Deterministic command path — NEVER calls the LLM.
        action = match_command(cleaned)
        if action is not None:
            logger.info(f"Direct voice command [{module_id}]: '{cleaned}' -> {action}")
            return VoiceResponse(
                type="command",
                module_id=module_id,
                transcript=cleaned,
                action=action,
                llm_called=False,
            )

        # Unmatched speech -> module knowledge-graph Q&A through local Ollama 4B.
        result = await qa_service.answer(module_id, cleaned)
        audio_b64: str | None = None
        audio_mime: str | None = None
        tts_error: str | None = None
        if synthesize_audio and result.answer:
            try:
                _sr, wav_bytes = await asyncio.to_thread(speech.synthesize_wav, result.answer)
                audio_b64 = wav_bytes_to_base64(wav_bytes)
                audio_mime = "audio/wav"
            except Exception as exc:
                logger.warning(f"Kokoro TTS failed: {exc}")
                tts_error = str(exc)

        return VoiceResponse(
            type="answer",
            module_id=module_id,
            transcript=cleaned,
            answer=result.answer,
            grounded=result.grounded,
            matched_concepts=result.matched_concepts,
            llm_called=result.llm_called,
            audio_base64=audio_b64,
            audio_mime=audio_mime,
            tts_error=tts_error,
            ollama_error=result.ollama_error,
            model=result.model,
        )

    @app.websocket("/api/events")
    async def events_socket(websocket: WebSocket):
        await event_hub.connect(websocket)
        try:
            while True:
                msg = await websocket.receive_json()
                if isinstance(msg, dict) and msg.get("type") == "set_module" and msg.get("module_id"):
                    active_state["module_id"] = str(msg["module_id"])
        except WebSocketDisconnect:
            event_hub.disconnect(websocket)
        except Exception:
            event_hub.disconnect(websocket)

    # Serve built frontend assets (single-origin HTTPS for phone & offline operation).
    dist_dir = Path(cfg.frontend_dist_dir)
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
        if cfg.modules_dir.is_dir():
            app.mount("/modules", StaticFiles(directory=str(cfg.modules_dir)), name="modules")
        mediapipe_dir = dist_dir / "mediapipe"
        if mediapipe_dir.is_dir():
            app.mount("/mediapipe", StaticFiles(directory=str(mediapipe_dir)), name="mediapipe")

        @app.get("/{full_path:path}")
        async def serve_spa(full_path: str):
            if full_path.startswith("api/") or full_path.startswith("fastrtc/"):
                raise HTTPException(status_code=404, detail="Not found")
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_relative_to(dist_dir.resolve()) and candidate.is_file():
                return FileResponse(str(candidate))
            index_file = dist_dir / "index.html"
            if index_file.is_file():
                return FileResponse(str(index_file))
            raise HTTPException(status_code=404, detail="Frontend build not found")

    return app


app = None if os.getenv("DISABLE_DEFAULT_APP") == "1" else create_app()


if __name__ == "__main__":
    import uvicorn

    cfg = get_settings()
    if app is None:
        app = create_app(cfg)
    ssl_kwargs: dict[str, Any] = {}
    if cfg.tls_cert_file.is_file() and cfg.tls_key_file.is_file():
        ssl_kwargs["ssl_certfile"] = str(cfg.tls_cert_file)
        ssl_kwargs["ssl_keyfile"] = str(cfg.tls_key_file)
        scheme = "https"
    else:
        scheme = "http"
        logger.warning(
            f"TLS cert/key not found at {cfg.tls_cert_file}. Starting HTTP only. "
            "Run 'python scripts/generate_cert.py' for phone HTTPS microphone/camera access."
        )
    logger.info(f"Starting server on {scheme}://{cfg.host}:{cfg.port}")
    uvicorn.run(app, host=cfg.host, port=cfg.port, **ssl_kwargs)
