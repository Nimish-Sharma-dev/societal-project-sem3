"""Tests for Ollama client helpers and ModuleQAService grounding behavior."""

import asyncio

from app.config import get_settings
from app.modules_repo import ModulesRepository
from app.ollama_client import strip_think_tags
from app.qa_service import ModuleQAService, clean_for_speech


class FakeOllama:
    def __init__(self, reply: str = "A longer string increases the time period.", fail: bool = False):
        self.model = "fake-4b"
        self.reply = reply
        self.fail = fail
        self.calls: list[tuple[str, str]] = []

    async def status(self):
        return (not self.fail), (not self.fail), [self.model]

    async def chat(self, system_prompt: str, user_prompt: str, model: str | None = None) -> str:
        self.calls.append((system_prompt, user_prompt))
        if self.fail:
            raise RuntimeError("connection refused")
        return self.reply

    def chat_sync(self, system_prompt: str, user_prompt: str, model: str | None = None) -> str:
        self.calls.append((system_prompt, user_prompt))
        if self.fail:
            raise RuntimeError("connection refused")
        return self.reply


def test_strip_think_tags() -> None:
    raw = "<think>Let me reason carefully.</think>\nThe period depends on length and gravity."
    assert strip_think_tags(raw) == "The period depends on length and gravity."
    orphan = "Let me check the question carefully.</think>\n\nThe period depends on length."
    assert strip_think_tags(orphan) == "The period depends on length."


def test_clean_for_speech_removes_markdown() -> None:
    assert clean_for_speech("**Period** increases with `length`.") == "Period increases with length."


def test_qa_service_grounds_in_graph_and_calls_ollama() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    fake_llm = FakeOllama(reply="<think>check graph</think> Increasing length increases the time period.")
    service = ModuleQAService(repo, fake_llm)

    # Simulate stripped think output coming from OllamaClient
    fake_llm.reply = "Increasing length increases the time period."
    result = asyncio.run(service.answer("pendulum", "How does length affect time period?"))

    assert result.grounded is True
    assert result.llm_called is True
    assert "length" in fake_llm.calls[0][1].lower()
    assert "Increasing length increases the time period." == result.answer


def test_qa_service_skips_llm_when_outside_module_graph() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    fake_llm = FakeOllama()
    service = ModuleQAService(repo, fake_llm)

    result = asyncio.run(service.answer("pendulum", "Tell me today's weather in Bengaluru"))
    assert result.grounded is False
    assert result.llm_called is False
    assert fake_llm.calls == []
    assert "outside the current" in result.answer.lower()


def test_qa_service_degrades_gracefully_when_ollama_down() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    fake_llm = FakeOllama(fail=True)
    service = ModuleQAService(repo, fake_llm)

    result = asyncio.run(service.answer("pendulum", "What is gravity in a pendulum?"))
    assert result.grounded is True
    assert result.ollama_error is not None
    assert "unavailable" in result.answer.lower()
    assert "gravity" in result.answer.lower()
