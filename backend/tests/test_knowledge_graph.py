"""Tests for module catalog loading, graph schema validation, and retrieval."""

import json

from app.config import get_settings
from app.knowledge_graph import retrieve_context, validate_graph
from app.modules_repo import ModulesRepository


def test_pendulum_catalog_and_graph_are_valid() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    modules = repo.list_modules()
    assert any(m.id == "pendulum" for m in modules)

    pendulum = repo.get_module("pendulum")
    assert pendulum.titleKey == "modules.pendulum.title"
    assert pendulum.model == "/modules/pendulum/model.glb"
    assert pendulum.graph == "/modules/pendulum/graph.json"

    graph = repo.load_graph("pendulum")
    errors = validate_graph(graph)
    assert errors == [], f"Graph validation errors: {errors}"


def test_retrieval_finds_length_and_period_relationship() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    graph = repo.load_graph("pendulum")
    ctx = retrieve_context(graph, "How does string length affect the time period?")
    assert ctx.has_match is True
    assert "length" in ctx.matched_node_ids
    assert "time_period" in ctx.matched_node_ids
    assert "Relationships:" in ctx.facts_text


def test_retrieval_finds_mass_independence() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    graph = repo.load_graph("pendulum")
    ctx = retrieve_context(graph, "Does a heavier bob swing faster?")
    assert ctx.has_match is True
    assert "mass_independence" in ctx.matched_node_ids or "bob" in ctx.matched_node_ids


def test_retrieval_rejects_unrelated_question() -> None:
    repo = ModulesRepository(get_settings().modules_dir)
    graph = repo.load_graph("pendulum")
    ctx = retrieve_context(graph, "Who won the cricket world cup in 2011?")
    assert ctx.has_match is False
    assert ctx.matched_node_ids == []


def test_validate_graph_catches_dangling_edge() -> None:
    bad_graph = {
        "moduleId": "bad",
        "title": "Bad",
        "nodes": [{"id": "a", "label": "A", "summary": "Summary A"}],
        "edges": [{"from": "a", "to": "missing", "relation": "affects"}],
    }
    errors = validate_graph(bad_graph)
    assert any("missing" in err for err in errors)
    # sanity check json serializability
    assert json.loads(json.dumps(bad_graph))["moduleId"] == "bad"
