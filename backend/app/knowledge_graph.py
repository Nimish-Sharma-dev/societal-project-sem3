"""Lightweight deterministic knowledge-graph retrieval for module-grounded Q&A."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

_STOPWORDS = frozenset(
    {
        "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
        "did", "for", "from", "get", "happens", "happen", "how", "i", "if",
        "in", "into", "is", "it", "its", "me", "my", "of", "on", "or", "tell",
        "that", "the", "their", "them", "then", "there", "these", "this", "to",
        "us", "was", "we", "what", "when", "where", "which", "who", "why", "will",
        "with", "would", "you", "your", "about", "explain", "define", "describe",
    }
)


def _tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {w for w in words if w not in _STOPWORDS and len(w) > 1}


def validate_graph(graph: dict[str, Any]) -> list[str]:
    """Return a list of validation errors for a module knowledge graph JSON."""
    errors: list[str] = []
    if not isinstance(graph, dict):
        return ["Graph root must be an object"]
    nodes = graph.get("nodes")
    edges = graph.get("edges")
    if not isinstance(nodes, list) or not nodes:
        errors.append("Graph must define a non-empty 'nodes' list")
        return errors
    if not isinstance(edges, list):
        errors.append("Graph must define an 'edges' list")
        return errors

    node_ids: set[str] = set()
    for idx, node in enumerate(nodes):
        nid = node.get("id")
        if not nid or not isinstance(nid, str):
            errors.append(f"Node at index {idx} is missing a string 'id'")
        elif nid in node_ids:
            errors.append(f"Duplicate node id '{nid}'")
        else:
            node_ids.add(nid)
        if not node.get("label"):
            errors.append(f"Node '{nid or idx}' missing 'label'")
        if not node.get("summary"):
            errors.append(f"Node '{nid or idx}' missing 'summary'")

    for idx, edge in enumerate(edges):
        src = edge.get("from")
        dst = edge.get("to")
        if src not in node_ids:
            errors.append(f"Edge {idx} references unknown 'from' node '{src}'")
        if dst not in node_ids:
            errors.append(f"Edge {idx} references unknown 'to' node '{dst}'")
        if not edge.get("relation"):
            errors.append(f"Edge {idx} missing 'relation'")
    return errors


@dataclass(frozen=True)
class GraphContext:
    module_id: str
    title: str
    matched_node_ids: list[str]
    matched_labels: list[str]
    facts_text: str
    has_match: bool


def retrieve_context(
    graph: dict[str, Any],
    question: str,
    max_nodes: int = 5,
    max_edges: int = 8,
) -> GraphContext:
    """Score graph nodes and incident edges against the question without embeddings."""
    module_id = str(graph.get("moduleId", "unknown"))
    title = str(graph.get("title", module_id))
    nodes: list[dict[str, Any]] = graph.get("nodes", [])
    edges: list[dict[str, Any]] = graph.get("edges", [])
    q_lower = question.lower().strip()
    q_tokens = _tokenize(question)

    node_by_id = {n["id"]: n for n in nodes if "id" in n}
    scored: list[tuple[float, dict[str, Any]]] = []

    for node in nodes:
        score = 0.0
        nid = str(node.get("id", ""))
        label = str(node.get("label", ""))
        summary = str(node.get("summary", ""))
        formula = str(node.get("formula", ""))
        keywords = [str(k).lower() for k in node.get("keywords", [])]

        # Exact phrase checks get the highest weight.
        if label.lower() and label.lower() in q_lower:
            score += 5.0
        for kw in keywords:
            if not kw:
                continue
            if " " in kw:
                if kw in q_lower:
                    score += 4.0
            elif kw in q_tokens:
                score += 3.0
            elif len(kw) >= 4 and any(t.startswith(kw[:4]) for t in q_tokens):
                score += 1.0

        # Token overlap with id, label, summary, formula.
        label_tokens = _tokenize(f"{nid.replace('_', ' ')} {label}")
        summary_tokens = _tokenize(f"{summary} {formula}")
        score += 2.0 * len(q_tokens & label_tokens)
        score += 0.75 * len(q_tokens & summary_tokens)

        if score > 0:
            scored.append((score, node))

    # Also boost nodes referenced by matching edge notes/relations.
    edge_scores: list[tuple[float, dict[str, Any]]] = []
    for edge in edges:
        note = str(edge.get("note", ""))
        rel = str(edge.get("relation", "")).replace("_", " ")
        e_tokens = _tokenize(f"{rel} {note}")
        overlap = len(q_tokens & e_tokens)
        if overlap > 0:
            edge_scores.append((float(overlap), edge))

    scored.sort(key=lambda item: item[0], reverse=True)
    # Require a meaningful threshold so totally off-topic questions are flagged ungrounded.
    # For single-concept queries like "what is gravity?", exact label/keyword hit gives >= 3.0.
    top_scored = [(s, n) for s, n in scored if s >= 1.5][:max_nodes]

    # Expand 1-hop along edges connected to the matched nodes.
    matched_ids = [n["id"] for _, n in top_scored]
    matched_set = set(matched_ids)
    selected_edges: list[dict[str, Any]] = []
    seen_edges: set[tuple[str, str, str]] = set()

    for _, edge in sorted(edge_scores, key=lambda x: x[0], reverse=True):
        key = (edge["from"], edge["relation"], edge["to"])
        if key not in seen_edges and (edge["from"] in matched_set or edge["to"] in matched_set):
            selected_edges.append(edge)
            seen_edges.add(key)
            if len(selected_edges) >= max_edges:
                break

    if len(selected_edges) < max_edges:
        for edge in edges:
            key = (edge["from"], edge["relation"], edge["to"])
            if key not in seen_edges and (edge["from"] in matched_set or edge["to"] in matched_set):
                selected_edges.append(edge)
                seen_edges.add(key)
                if len(selected_edges) >= max_edges:
                    break

    # Include 1-hop neighbor summaries for richer grounding (without altering matched_ids).
    neighbor_ids: list[str] = []
    for edge in selected_edges:
        for endpoint in (edge["from"], edge["to"]):
            if endpoint not in matched_set and endpoint not in neighbor_ids and endpoint in node_by_id:
                neighbor_ids.append(endpoint)

    if not matched_ids:
        return GraphContext(
            module_id=module_id,
            title=title,
            matched_node_ids=[],
            matched_labels=[],
            facts_text="",
            has_match=False,
        )

    lines: list[str] = [f"Module: {title}"]
    lines.append("Concepts:")
    for nid in matched_ids + neighbor_ids[:3]:
        node = node_by_id[nid]
        formula = f" Formula: {node['formula']}." if node.get("formula") else ""
        lines.append(f"- {node['label']}: {node['summary']}{formula}")

    if selected_edges:
        lines.append("Relationships:")
        for edge in selected_edges:
            src_label = node_by_id.get(edge["from"], {}).get("label", edge["from"])
            dst_label = node_by_id.get(edge["to"], {}).get("label", edge["to"])
            rel_label = str(edge["relation"]).replace("_", " ")
            note = f" ({edge['note']})" if edge.get("note") else ""
            lines.append(f"- {src_label} {rel_label} {dst_label}{note}")

    return GraphContext(
        module_id=module_id,
        title=title,
        matched_node_ids=matched_ids,
        matched_labels=[node_by_id[nid]["label"] for nid in matched_ids],
        facts_text="\n".join(lines),
        has_match=True,
    )
