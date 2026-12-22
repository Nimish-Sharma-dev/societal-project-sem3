"""Knowledge-graph-grounded question answering using the local Ollama 4B model."""

from __future__ import annotations

import re
from dataclasses import dataclass

from loguru import logger

from .knowledge_graph import retrieve_context
from .modules_repo import ModulesRepository
from .ollama_client import OllamaClient

_MARKDOWN_CLEAN_RE = re.compile(r"[`_#]+|\*\*+")


def clean_for_speech(text: str) -> str:
    """Make an answer crisp and readable for both UI display and Kokoro TTS playback."""
    cleaned = _MARKDOWN_CLEAN_RE.sub("", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


@dataclass(frozen=True)
class QAResult:
    module_id: str
    question: str
    answer: str
    grounded: bool
    matched_concepts: list[str]
    llm_called: bool
    ollama_error: str | None = None
    model: str | None = None


def _build_prompts(module_title: str, facts_text: str, question: str) -> tuple[str, str]:
    system_prompt = (
        f"You are a friendly, concise physics tutor for school students studying the '{module_title}' module. "
        "Answer using ONLY the provided module knowledge graph facts. "
        "If the facts do not cover the student's question, clearly say that this topic is not in the current module notes yet. "
        "Answer directly in at most two short English sentences. Use equations only when requested. "
        "Do not use markdown bullets, asterisks, bold text, or LaTeX."
    )
    user_prompt = (
        f"Knowledge graph facts:\n{facts_text}\n\n"
        f"Student question: {question}\n\n"
        "Answer:"
    )
    return system_prompt, user_prompt


def _out_of_scope_message(module_title: str, graph_topics: list[str]) -> str:
    topics = ", ".join(graph_topics[:5]) if graph_topics else "the concepts in this module"
    return (
        f"That question is outside the current {module_title} notes. "
        f"Try asking about {topics}."
    )


class ModuleQAService:
    def __init__(self, modules_repo: ModulesRepository, ollama_client: OllamaClient):
        self.modules_repo = modules_repo
        self.ollama_client = ollama_client

    async def answer(self, module_id: str, question: str) -> QAResult:
        graph = self.modules_repo.load_graph(module_id)
        ctx = retrieve_context(graph, question, max_nodes=3, max_edges=2)
        all_labels = [str(n.get("label", "")) for n in graph.get("nodes", []) if n.get("label")]

        if not ctx.has_match:
            return QAResult(
                module_id=module_id,
                question=question,
                answer=_out_of_scope_message(ctx.title, all_labels),
                grounded=False,
                matched_concepts=[],
                llm_called=False,
                model=self.ollama_client.model,
            )

        system_prompt, user_prompt = _build_prompts(ctx.title, ctx.facts_text, question)
        try:
            raw_answer = await self.ollama_client.chat(system_prompt, user_prompt)
            answer_text = clean_for_speech(raw_answer) or _out_of_scope_message(ctx.title, all_labels)
            return QAResult(
                module_id=module_id,
                question=question,
                answer=answer_text,
                grounded=True,
                matched_concepts=ctx.matched_labels,
                llm_called=True,
                model=self.ollama_client.model,
            )
        except Exception as exc:
            logger.warning(f"Ollama call failed ({self.ollama_client.model}): {exc}")
            # Provide concise graph facts as an honest degraded fallback with error notice.
            fallback_summary = " ".join(
                str(n.get("summary", ""))
                for n in graph.get("nodes", [])
                if n.get("id") in ctx.matched_node_ids[:2]
            ).strip()
            answer_text = (
                f"The local AI tutor ({self.ollama_client.model}) is currently unavailable, "
                f"but from the module notes: {fallback_summary}"
                if fallback_summary
                else f"The local AI tutor ({self.ollama_client.model}) is currently unavailable. Please start Ollama and try again."
            )
            return QAResult(
                module_id=module_id,
                question=question,
                answer=answer_text,
                grounded=True,
                matched_concepts=ctx.matched_labels,
                llm_called=True,
                ollama_error=str(exc),
                model=self.ollama_client.model,
            )

    def answer_sync(self, module_id: str, question: str) -> QAResult:
        """Synchronous variant used by FastRTC ReplyOnPause worker threads."""
        graph = self.modules_repo.load_graph(module_id)
        ctx = retrieve_context(graph, question, max_nodes=3, max_edges=2)
        all_labels = [str(n.get("label", "")) for n in graph.get("nodes", []) if n.get("label")]

        if not ctx.has_match:
            return QAResult(
                module_id=module_id,
                question=question,
                answer=_out_of_scope_message(ctx.title, all_labels),
                grounded=False,
                matched_concepts=[],
                llm_called=False,
                model=self.ollama_client.model,
            )

        system_prompt, user_prompt = _build_prompts(ctx.title, ctx.facts_text, question)
        try:
            raw_answer = self.ollama_client.chat_sync(system_prompt, user_prompt)
            answer_text = clean_for_speech(raw_answer) or _out_of_scope_message(ctx.title, all_labels)
            return QAResult(
                module_id=module_id,
                question=question,
                answer=answer_text,
                grounded=True,
                matched_concepts=ctx.matched_labels,
                llm_called=True,
                model=self.ollama_client.model,
            )
        except Exception as exc:
            logger.warning(f"Ollama sync call failed ({self.ollama_client.model}): {exc}")
            fallback_summary = " ".join(
                str(n.get("summary", ""))
                for n in graph.get("nodes", [])
                if n.get("id") in ctx.matched_node_ids[:2]
            ).strip()
            answer_text = (
                f"The local AI tutor ({self.ollama_client.model}) is currently unavailable, "
                f"but from the module notes: {fallback_summary}"
                if fallback_summary
                else f"The local AI tutor ({self.ollama_client.model}) is currently unavailable."
            )
            return QAResult(
                module_id=module_id,
                question=question,
                answer=answer_text,
                grounded=True,
                matched_concepts=ctx.matched_labels,
                llm_called=True,
                ollama_error=str(exc),
                model=self.ollama_client.model,
            )
