"""Minimal local Ollama HTTP client (no cloud SDKs or LiteLLM needed)."""

from __future__ import annotations

import re
from typing import Any

import httpx

_THINK_TAG_RE = re.compile(r"<think>.*?</think>\s*", flags=re.DOTALL | re.IGNORECASE)


def strip_think_tags(text: str) -> str:
    """Remove reasoning <think>...</think> blocks (including orphan leading reasoning ending in </think>)."""
    cleaned = _THINK_TAG_RE.sub("", text)
    if "</think>" in cleaned.lower():
        parts = re.split(r"</think>", cleaned, flags=re.IGNORECASE)
        cleaned = parts[-1]
    return cleaned.strip()


class OllamaClient:
    def __init__(
        self,
        api_base: str = "http://127.0.0.1:11434",
        model: str = "gemma3:4b",
        temperature: float = 0.2,
        timeout_seconds: float = 90.0,
    ):
        self.api_base = api_base.rstrip("/")
        self.model = model
        self.temperature = temperature
        self.timeout_seconds = timeout_seconds

    async def status(self) -> tuple[bool, bool, list[str]]:
        """Return (reachable, configured_model_installed, available_model_names)."""
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.get(f"{self.api_base}/api/tags")
                resp.raise_for_status()
                payload = resp.json()
        except Exception:
            return False, False, []

        models = [str(m.get("name", "")) for m in payload.get("models", []) if m.get("name")]
        target = self.model
        installed = target in models or any(m.split(":")[0] == target and ":" not in target for m in models)
        return True, installed, models

    async def warm_up(self) -> None:
        """Load only an installed model. Never initiate a pull."""
        reachable, installed, _ = await self.status()
        if not (reachable and installed):
            raise RuntimeError(f"Local model {self.model} is unavailable")
        async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
            response = await client.post(
                f"{self.api_base}/api/generate",
                json={"model": self.model, "prompt": "", "stream": False, "keep_alive": "30m"},
            )
            response.raise_for_status()

    async def chat(
        self,
        system_prompt: str,
        user_prompt: str,
        model: str | None = None,
    ) -> str:
        chosen_model = model or self.model
        payload: dict[str, Any] = {
            "model": chosen_model,
            "keep_alive": "30m",
            "stream": False,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "options": {
                "temperature": self.temperature,
                "num_predict": 112,
            },
        }
        # Disable extended thinking on Qwen3 models so spoken answers stay fast.
        if chosen_model.lower().startswith("qwen3"):
            payload["think"] = False

        async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
            resp = await client.post(f"{self.api_base}/api/chat", json=payload)
            resp.raise_for_status()
            data = resp.json()

        content = str(data.get("message", {}).get("content", ""))
        cleaned = strip_think_tags(content)
        return cleaned

    def chat_sync(
        self,
        system_prompt: str,
        user_prompt: str,
        model: str | None = None,
    ) -> str:
        chosen_model = model or self.model
        payload: dict[str, Any] = {
            "model": chosen_model,
            "keep_alive": "30m",
            "stream": False,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "options": {
                "temperature": self.temperature,
                "num_predict": 112,
            },
        }
        if chosen_model.lower().startswith("qwen3"):
            payload["think"] = False

        with httpx.Client(timeout=self.timeout_seconds) as client:
            resp = client.post(f"{self.api_base}/api/chat", json=payload)
            resp.raise_for_status()
            data = resp.json()

        content = str(data.get("message", {}).get("content", ""))
        return strip_think_tags(content)
