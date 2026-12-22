from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import create_app
from app.speech.spoken_math import spoken_math
from app.qa_service import clean_for_speech


@pytest.mark.parametrize("formula", [
    "F = -m * g * sin(theta)", "F = -m g sin(theta)", "F = −mg sin θ", r"F=-mg\sin(\theta)",
])
def test_restoring_sign_survives_narration(formula):
    display = clean_for_speech(formula)
    assert display == formula
    spoken = spoken_math(display)
    assert "minus the product of mass" in spoken
    assert "sine of the angle" in spoken


@pytest.mark.parametrize("formula", [
    "T = 2 * pi * sqrt(L / g)", "T = 2 pi sqrt(L / g)", "T=2π√(L/g)",
    r"T=2\pi\sqrt{\frac{L}{g}}",
])
def test_period_narrates_the_entire_ratio(formula):
    spoken = spoken_math(formula)
    assert "two times pi" in spoken
    assert "square root of the ratio of length to gravitational acceleration" in spoken
    assert "sqrt" not in spoken


def test_other_graph_equations_and_plain_prose():
    assert "inversely proportional" in spoken_math("T ∝ 1 / √(g)")
    assert "inversely proportional" in spoken_math("T proportional to 1 / sqrt(g)")
    assert "square root of length" in spoken_math("T proportional to sqrt(L)")
    assert spoken_math("f = 1 / T") == "frequency equals one divided by the period"
    assert spoken_math("A back-and-forth swing.") == "A back-and-forth swing."


def test_offline_defaults_and_explicit_overrides(monkeypatch):
    monkeypatch.setenv("LOCAL_FILES_ONLY", "1")
    monkeypatch.delenv("PRELOAD_STT", raising=False)
    monkeypatch.delenv("PRELOAD_TTS", raising=False)
    assert get_settings().preload_stt and get_settings().preload_tts
    monkeypatch.setenv("PRELOAD_TTS", "0")
    assert not get_settings().preload_tts


def test_failed_voice_probe_cannot_report_ready():
    from unittest.mock import AsyncMock, Mock

    settings = replace(get_settings(), local_files_only=True, preload_stt=True,
                       preload_tts=True, enable_fastrtc=False)
    speech = Mock()
    speech.stt.model_size = "base.en"
    speech.stt.initialized = True
    speech.tts.initialized = True
    speech.tts.default_voice = "af_heart"
    speech.tts.voice_ready = False
    speech.synthesize_wav.side_effect = RuntimeError("voice missing")
    llm = Mock(model="gemma3:4b", status=AsyncMock(return_value=(True, True, ["gemma3:4b"])),
               warm_up=AsyncMock())
    with TestClient(create_app(settings, speech, llm)) as client:
        report = client.get("/api/health").json()
        assert report["status"] == "degraded"
        assert not report["kokoro_ready"]
        llm.warm_up.assert_awaited_once()
        speech.synthesize_wav.assert_called_once_with("Ready.")
