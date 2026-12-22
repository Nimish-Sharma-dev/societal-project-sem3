# Modified from enricollen/fastRTC-voice-agent (Apache-2.0):
#   main.py and main_custom_ui.py
# Changes:
#   - Removed weather tool, LlamaIndex ReActAgent, LiteLLM, cloud LLMs, ElevenLabs, Groq, OpenAI,
#     and Gradio phone tunneling (--phone).
#   - Replaced agent invocation with deterministic match_command() bypass + module knowledge-graph
#     grounded local Ollama Q&A (ModuleQAService).
#   - Uses local Whisper STT and local Kokoro TTS via SpeechService.
"""Local FastRTC WebRTC voice stream adapter."""

from __future__ import annotations

from typing import Any, Callable, Generator, Tuple

import numpy as np
from loguru import logger

from .command_matcher import match_command
from .qa_service import ModuleQAService
from .speech.speech_service import SpeechService

_COMMAND_CONFIRMATIONS = {
    "rotateLeft": "Rotating left.",
    "rotateRight": "Rotating right.",
    "zoomIn": "Zooming in.",
    "zoomOut": "Zooming out.",
    "stop": "Stopped.",
    "start": "Started.",
    "reset": "View reset.",
}


def build_voice_turn_handler(
    speech_service: SpeechService,
    qa_service: ModuleQAService,
    get_active_module_id: Callable[[], str],
    emit_event: Callable[[dict[str, Any]], None] | None = None,
) -> Callable[[Tuple[int, np.ndarray]], Generator[Tuple[int, np.ndarray], None, None]]:
    """Build a FastRTC ReplyOnPause handler that keeps commands off the LLM."""

    def _emit(payload: dict[str, Any]) -> None:
        if emit_event is not None:
            try:
                emit_event(payload)
            except Exception as exc:
                logger.debug(f"Event broadcast skipped: {exc}")

    def handle_audio(
        audio: Tuple[int, np.ndarray],
    ) -> Generator[Tuple[int, np.ndarray], None, None]:
        module_id = get_active_module_id()
        try:
            transcript = speech_service.speech_to_text(audio)
        except Exception as exc:
            logger.error(f"FastRTC Whisper STT error: {exc}")
            _emit({"type": "error", "module_id": module_id, "message": f"Speech recognition error: {exc}"})
            return

        if not transcript.strip():
            return

        action = match_command(transcript)
        if action is not None:
            logger.info(f"FastRTC direct command: '{transcript}' -> {action}")
            _emit(
                {
                    "type": "command",
                    "module_id": module_id,
                    "transcript": transcript,
                    "action": action,
                    "llm_called": False,
                }
            )
            confirmation = _COMMAND_CONFIRMATIONS.get(action, "Done.")
            try:
                yield from speech_service.text_to_speech(confirmation)
            except Exception as exc:
                logger.warning(f"FastRTC Kokoro TTS confirmation skipped: {exc}")
            return

        result = qa_service.answer_sync(module_id, transcript)
        _emit(
            {
                "type": "answer",
                "module_id": module_id,
                "transcript": transcript,
                "answer": result.answer,
                "grounded": result.grounded,
                "matched_concepts": result.matched_concepts,
                "llm_called": result.llm_called,
                "ollama_error": result.ollama_error,
            }
        )
        try:
            yield from speech_service.text_to_speech(result.answer)
        except Exception as exc:
            logger.warning(f"FastRTC Kokoro TTS answer skipped: {exc}")

    return handle_audio


def create_fastrtc_stream(
    speech_service: SpeechService,
    qa_service: ModuleQAService,
    get_active_module_id: Callable[[], str],
    emit_event: Callable[[dict[str, Any]], None] | None = None,
):
    """Create a local-only FastRTC audio Stream (ReplyOnPause)."""
    from fastrtc import AlgoOptions, ReplyOnPause, Stream

    handler = build_voice_turn_handler(
        speech_service=speech_service,
        qa_service=qa_service,
        get_active_module_id=get_active_module_id,
        emit_event=emit_event,
    )
    return Stream(
        modality="audio",
        mode="send-receive",
        handler=ReplyOnPause(
            handler,
            algo_options=AlgoOptions(
                speech_threshold=0.25,
                audio_chunk_duration=0.6,
                started_talking_threshold=0.35,
            ),
            can_interrupt=True,
        ),
        track_constraints={
            "echoCancellation": True,
            "noiseSuppression": True,
            "autoGainControl": True,
            "sampleRate": {"ideal": 24000},
            "channelCount": {"exact": 1},
        },
    )
