"""Integration tests for FastAPI endpoints and FastRTC handler (with stubbed AI services)."""

import io
from dataclasses import replace

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.audio_utils import encode_pcm16_wav
from app.config import get_settings
from app.fastrtc_stream import build_voice_turn_handler
from app.main import create_app
from app.modules_repo import ModulesRepository
from app.qa_service import ModuleQAService


class FakeSTT:
    def __init__(self, transcript: str):
        self.transcript = transcript
        self.model_size = "fake-base.en"
        self.initialized = True

    def initialize(self) -> None:
        self.initialized = True

    def speech_to_text(self, audio, language_code=None, **kwargs) -> str:
        return self.transcript

    def transcribe_bytes(self, audio_bytes: bytes, filename: str = "recording.wav", language_code=None) -> str:
        return self.transcript


class FakeTTS:
    def __init__(self):
        self.default_voice = "af_heart"
        self.initialized = True
        self.sample_rate = 24000

    def initialize(self) -> None:
        self.initialized = True

    def text_to_speech(self, text: str, voice_id=None, language=None, speed=None, **kwargs):
        arr = np.zeros((1, 240), dtype=np.float32)
        yield (self.sample_rate, arr)

    def synthesize_array(self, text: str, voice_id=None, speed=None):
        return self.sample_rate, np.zeros((1, 240), dtype=np.float32)


class FakeSpeechService:
    def __init__(self, transcript: str = ""):
        self.stt = FakeSTT(transcript)
        self.tts = FakeTTS()

    def speech_to_text(self, audio, language_code=None, **kwargs) -> str:
        return self.stt.speech_to_text(audio)

    def transcribe_bytes(self, audio_bytes: bytes, filename: str = "recording.wav", language_code=None) -> str:
        return self.stt.transcribe_bytes(audio_bytes, filename)

    def text_to_speech(self, text: str, voice_id=None, speed=None, **kwargs):
        yield from self.tts.text_to_speech(text)

    def synthesize_wav(self, text: str, voice_id=None, speed=None):
        sr, arr = self.tts.synthesize_array(text)
        return sr, encode_pcm16_wav(arr, sr)


class SpyOllama:
    def __init__(self):
        self.model = "gemma3:4b"
        self.calls = 0

    async def status(self):
        return True, True, ["gemma3:4b"]

    async def chat(self, system_prompt: str, user_prompt: str, model=None) -> str:
        self.calls += 1
        return "Time period increases when the pendulum string is made longer."

    def chat_sync(self, system_prompt: str, user_prompt: str, model=None) -> str:
        self.calls += 1
        return "Time period increases when the pendulum string is made longer."


def _make_client(transcript: str):
    settings = replace(get_settings(), enable_fastrtc=False, preload_stt=False, preload_tts=False)
    llm = SpyOllama()
    speech = FakeSpeechService(transcript=transcript)
    app = create_app(settings=settings, speech_service=speech, ollama_client=llm)
    return TestClient(app), llm


@pytest.mark.parametrize(("phrase", "action"), [
    ("Rotate left, please.", "rotateLeft"), ("rotate right", "rotateRight"),
    ("zoom in", "zoomIn"), ("zoom out", "zoomOut"),
    ("stop", "stop"), ("start", "start"), ("reset", "reset"),
])
def test_voice_command_bypasses_ollama(phrase, action) -> None:
    client, llm = _make_client(phrase)
    wav = encode_pcm16_wav(np.zeros(1600, dtype=np.float32), 16000)

    resp = client.post(
        "/api/voice",
        data={"module_id": "pendulum", "synthesize_audio": "true"},
        files={"audio": ("cmd.wav", io.BytesIO(wav), "audio/wav")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["type"] == "command"
    assert body["action"] == action
    assert body["llm_called"] is False
    assert llm.calls == 0


@pytest.mark.parametrize(("question", "concept"), [
    ("How does length change the time period?", "length"),
    ("What is a simple pendulum?", "simple pendulum"),
    ("How does length affect the time period?", "time period"),
    ("What is restoring force?", "restoring force"),
    ("How does gravity affect the pendulum?", "gravity"),
])
def test_voice_question_calls_ollama_and_returns_tts_audio(question, concept) -> None:
    client, llm = _make_client(question)
    wav = encode_pcm16_wav(np.zeros(1600, dtype=np.float32), 16000)

    resp = client.post(
        "/api/voice",
        data={"module_id": "pendulum", "synthesize_audio": "true"},
        files={"audio": ("q.wav", io.BytesIO(wav), "audio/wav")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["type"] == "answer"
    assert body["llm_called"] is True
    assert body["grounded"] is True
    assert any(concept in label.lower() for label in body["matched_concepts"])
    assert body["audio_mime"] == "audio/wav"
    assert body["audio_base64"] is not None
    assert llm.calls == 1


def test_typed_ask_endpoint_and_health() -> None:
    client, llm = _make_client("")
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    resp = client.post("/api/ask", json={"module_id": "pendulum", "question": "What is restoring force?"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["grounded"] is True
    assert body["audio_base64"] is not None
    assert llm.calls == 1


def test_fastrtc_turn_handler_routes_command_without_llm() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    llm = SpyOllama()
    qa = ModuleQAService(repo, llm)
    events = []
    speech = FakeSpeechService(transcript="stop")
    handler = build_voice_turn_handler(speech, qa, lambda: "pendulum", events.append)

    chunks = list(handler((16000, np.zeros((1, 800), dtype=np.float32))))
    assert len(chunks) == 1
    assert events[0]["type"] == "command"
    assert events[0]["action"] == "stop"
    assert llm.calls == 0
